-- Art Éclat — 14 : back-office complet (spec 16 ; phase 9)
-- Retrait des avis clients (décision du propriétaire), journal d'audit automatique des
-- modifications faites par l'administrateur, historique des pages, actions sur les œuvres
-- (vente hors site, libération), rapprochement du relevé bancaire, visites et clients.

-- ---------------------------------------------------------------------------
-- 1. Pas d'avis clients (décision du propriétaire, D65)
-- Rien n'est supprimé : la table `reviews` (vide) reste en place mais n'est plus utilisée, la
-- section d'accueil « avis » est désactivée et la demande d'avis après livraison n'est plus envoyée.
-- ---------------------------------------------------------------------------
update public.home_sections set enabled = false where type = 'reviews';

create or replace function public.mark_order_delivered(p_order_id uuid, p_delivered_on date default null)
returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_at timestamptz;
begin
  perform private.require_admin();
  v_order := private.lock_order(p_order_id);
  if v_order.status <> 'shipped' then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  -- Date saisie : midi, heure de Paris (le délai de rétractation court à partir de ce jour).
  v_at := case when p_delivered_on is null then now()
               else ((p_delivered_on + time '12:00') at time zone 'Europe/Paris') end;
  if v_at > now() + interval '1 day' then
    raise exception 'invalid_date' using errcode = '22023';
  end if;
  update public.orders set status = 'delivered', delivered_at = v_at
    where id = p_order_id returning * into v_order;
  perform private.add_order_event(p_order_id, 'delivered', 'Votre œuvre a été livrée');
  perform private.audit('order.delivered', p_order_id);
  return v_order;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Journal d'audit automatique (16 : « journal d'audit de chaque action sensible »)
-- Seules les modifications faites avec une session administrateur sont journalisées (les
-- scripts d'import, avec la clé secrète, ne le sont pas). Mise à jour : seuls les champs
-- modifiés sont gardés, avant et après.
-- ---------------------------------------------------------------------------
create function private.audit_admin_change() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_before jsonb := '{}';
  v_after jsonb := '{}';
  v_id text;
  k text;
begin
  if not private.is_admin() then
    return null;
  end if;
  if tg_op <> 'INSERT' then
    v_old := to_jsonb(old) - 'search' - 'updated_at' - 'created_at';
  end if;
  if tg_op <> 'DELETE' then
    v_new := to_jsonb(new) - 'search' - 'updated_at' - 'created_at';
  end if;

  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(v_new) loop
      if (v_new -> k) is distinct from (v_old -> k) then
        v_before := v_before || jsonb_build_object(k, v_old -> k);
        v_after := v_after || jsonb_build_object(k, v_new -> k);
      end if;
    end loop;
    if v_after = '{}'::jsonb then
      return null;
    end if;
  else
    v_before := v_old;
    v_after := v_new;
  end if;

  v_id := coalesce(v_new ->> 'id', v_old ->> 'id', v_new ->> 'slug', v_old ->> 'slug',
                   v_new ->> 'code', v_old ->> 'code');
  insert into public.audit_log (actor, action, entity, entity_id, before, after)
  values ((select auth.uid()), tg_table_name || '.' || lower(tg_op), tg_table_name, v_id,
          v_before, v_after);
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'artworks', 'artwork_variants', 'artists', 'categories', 'home_sections', 'menus', 'pages',
    'faq', 'gift_cards'
  ] loop
    execute format(
      'create trigger audit_admin after insert or update or delete on public.%I
         for each row execute function private.audit_admin_change()', t);
  end loop;
end;
$$;

create index audit_log_created_idx on public.audit_log (created_at desc);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);

-- ---------------------------------------------------------------------------
-- 3. Pages versionnées (16.6) : chaque modification garde la version précédente.
-- ---------------------------------------------------------------------------
create table public.page_versions (
  id bigint generated always as identity primary key,
  slug text not null references public.pages on delete cascade on update cascade,
  version int not null,
  title text not null,
  body_html text,
  seo jsonb,
  updated_by uuid,
  created_at timestamptz not null default now()
);
create index page_versions_slug_idx on public.page_versions (slug, version desc);
alter table public.page_versions enable row level security;
create policy page_versions_admin_read on public.page_versions for select to authenticated
  using ((select private.is_admin()));

create function private.pages_keep_version() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (new.title, new.body_html, new.seo) is distinct from (old.title, old.body_html, old.seo) then
    insert into public.page_versions (slug, version, title, body_html, seo, updated_by, created_at)
    values (old.slug, old.version, old.title, old.body_html, old.seo, old.updated_by, old.updated_at);
    new.version := old.version + 1;
    new.updated_by := (select auth.uid());
  end if;
  return new;
end;
$$;
create trigger pages_keep_version before update on public.pages
  for each row execute function private.pages_keep_version();

-- ---------------------------------------------------------------------------
-- 4. Œuvres : vente hors site, libération d'une réservation (16.2)
-- ---------------------------------------------------------------------------
create function public.admin_mark_artwork_sold(p_artwork_id uuid) returns public.artworks
language plpgsql security definer set search_path = ''
as $$
declare v_art public.artworks;
begin
  perform private.require_admin();
  select * into v_art from public.artworks where id = p_artwork_id for update;
  if not found then
    raise exception 'artwork_not_found' using errcode = 'P0002';
  end if;
  if v_art.status not in ('available', 'hidden', 'draft') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  if v_art.kind = 'edition' then
    -- Un exemplaire vendu hors site : le stock baisse d'une unité.
    if v_art.stock < 1 then
      raise exception 'out_of_stock' using errcode = 'P0001';
    end if;
    update public.artworks set stock = stock - 1 where id = p_artwork_id;
    perform private.refresh_edition_status(p_artwork_id);
  else
    update public.artworks set status = 'sold', stock = 0, reserved_until = null,
      reserved_order_id = null where id = p_artwork_id;
  end if;
  select * into v_art from public.artworks where id = p_artwork_id;
  return v_art;
end;
$$;

-- Réservation liée à une commande en attente : la commande est annulée (le client est prévenu)
-- et l'œuvre remise en vente ; réservation orpheline : l'œuvre redevient disponible.
create function public.admin_release_artwork(p_artwork_id uuid) returns public.artworks
language plpgsql security definer set search_path = ''
as $$
declare
  v_art public.artworks;
  v_status public.order_status;
begin
  perform private.require_admin();
  select * into v_art from public.artworks where id = p_artwork_id for update;
  if not found then
    raise exception 'artwork_not_found' using errcode = 'P0002';
  end if;
  if v_art.status <> 'reserved' then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  if v_art.reserved_order_id is not null then
    select status into v_status from public.orders where id = v_art.reserved_order_id;
    if v_status in ('pending_payment', 'payment_partial') then
      perform private.cancel_order_internal(v_art.reserved_order_id, 'admin');
    end if;
  end if;
  select * into v_art from public.artworks where id = p_artwork_id for update;
  if v_art.status = 'reserved' then
    if v_art.kind = 'edition' then
      perform private.refresh_edition_status(p_artwork_id);
    else
      update public.artworks set status = 'available', reserved_until = null,
        reserved_order_id = null where id = p_artwork_id;
    end if;
  end if;
  perform private.audit('artwork.release', v_art.reserved_order_id,
    jsonb_build_object('artwork_id', p_artwork_id));
  select * into v_art from public.artworks where id = p_artwork_id;
  return v_art;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Relevé bancaire (12.8) : une ligne de relevé ne sert qu'une fois.
-- ---------------------------------------------------------------------------
alter table public.payments add column statement_line text unique;

create function public.confirm_statement_payment(
  p_order_id uuid, p_amount_cents int, p_received_on date, p_line_key text, p_label text default null
) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare v_order public.orders;
begin
  perform private.require_admin();
  if coalesce(length(p_line_key), 0) < 16 then
    raise exception 'invalid_line' using errcode = '22023';
  end if;
  if exists (select 1 from public.payments where statement_line = p_line_key) then
    raise exception 'line_already_used' using errcode = 'P0001';
  end if;
  v_order := public.confirm_payment(p_order_id, p_amount_cents, p_received_on, 'classique',
    left('Relevé bancaire : ' || coalesce(p_label, ''), 500));
  update public.payments set statement_line = p_line_key
    where id = (select id from public.payments
                where order_id = p_order_id and statement_line is null
                order by created_at desc limit 1);
  return v_order;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Visites (mesure interne sans cookie, D1) et clients (16.8)
-- Le propriétaire ne veut aucune statistique de ventes : seulement les visites.
-- ---------------------------------------------------------------------------
create function public.admin_visit_stats(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_from date;
begin
  perform private.require_admin();
  v_from := v_today - (greatest(1, least(coalesce(p_days, 30), 366)) - 1);
  return jsonb_build_object(
    'from', v_from,
    'to', v_today,
    'days', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d::date, 'visitors', coalesce(v.visitors, 0), 'views', coalesce(v.views, 0))
        order by d), '[]'::jsonb)
      from generate_series(v_from, v_today, interval '1 day') d
      left join (
        select day, count(distinct visitor_hash) as visitors, count(*) as views
        from public.page_views where day >= v_from group by day
      ) v on v.day = d::date),
    'top_pages', (
      select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', n) order by n desc), '[]'::jsonb)
      from (select path, count(*) as n from public.page_views where day >= v_from
            group by path order by n desc limit 10) t),
    'top_artworks', (
      select coalesce(jsonb_agg(jsonb_build_object('slug', a.slug, 'title', a.title, 'views', t.n)
             order by t.n desc), '[]'::jsonb)
      from (select artwork_id, count(*) as n from public.page_views
            where day >= v_from and artwork_id is not null
            group by artwork_id order by n desc limit 10) t
      join public.artworks a on a.id = t.artwork_id),
    'referrers', (
      select coalesce(jsonb_agg(jsonb_build_object('host', h, 'views', n) order by n desc), '[]'::jsonb)
      from (select coalesce(nullif(utm_source, ''), referrer_host, 'direct') as h, count(*) as n
            from public.page_views where day >= v_from group by 1 order by n desc limit 10) t),
    'devices', (
      select coalesce(jsonb_object_agg(coalesce(device, 'inconnu'), n), '{}'::jsonb)
      from (select device, count(distinct (day, visitor_hash)) as n from public.page_views
            where day >= v_from group by device) t)
  );
end;
$$;

-- Clients : acheteurs (commandes) et comptes clients, réunis par adresse e-mail.
create function public.admin_customers(p_search text default null, p_limit int default 200)
returns table (
  email text, first_name text, last_name text, has_account boolean, orders_count int,
  last_order_at timestamptz, account_created_at timestamptz, newsletter boolean
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  return query
  with o as (
    select lower(x.email) as email, (array_agg(x.first_name order by x.created_at desc))[1] as first_name,
           (array_agg(x.last_name order by x.created_at desc))[1] as last_name,
           count(*)::int as n, max(x.created_at) as last_at
    from public.orders x group by lower(x.email)
  ), u as (
    select lower(au.email) as email, p.first_name, p.last_name, au.created_at
    from auth.users au join public.profiles p on p.id = au.id
    where p.role = 'customer' and au.email is not null
  )
  select coalesce(o.email, u.email)::text, coalesce(u.first_name, o.first_name)::text,
         coalesce(u.last_name, o.last_name)::text, u.email is not null, coalesce(o.n, 0),
         o.last_at, u.created_at,
         exists (select 1 from public.newsletter_subscribers ns
                 where lower(ns.email) = coalesce(o.email, u.email)
                   and ns.confirmed_at is not null and ns.unsubscribed_at is null)
  from o full join u on u.email = o.email
  where p_search is null or trim(p_search) = ''
     or coalesce(o.email, u.email) ilike '%' || trim(p_search) || '%'
     or coalesce(u.last_name, o.last_name, '') ilike '%' || trim(p_search) || '%'
  order by coalesce(o.last_at, u.created_at) desc nulls last
  limit greatest(1, least(coalesce(p_limit, 200), 1000));
end;
$$;

-- ---------------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------------
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated, service_role;

do $$
declare f text;
begin
  foreach f in array array[
    'public.mark_order_delivered(uuid, date)',
    'public.admin_mark_artwork_sold(uuid)',
    'public.admin_release_artwork(uuid)',
    'public.confirm_statement_payment(uuid, int, date, text, text)',
    'public.admin_visit_stats(int)',
    'public.admin_customers(text, int)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;
