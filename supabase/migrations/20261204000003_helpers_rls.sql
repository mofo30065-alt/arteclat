-- Art Éclat — 3/6 : fonctions utilitaires, triggers, RLS, vues publiques (spec 17.1, 17.2)

-- ---------------------------------------------------------------------------
-- Fonctions utilitaires
-- ---------------------------------------------------------------------------
create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Appel de confiance : clé secrète (service_role) ou connexion directe à la base
-- (migrations, tests SQL). Via l'API, request.jwt.claims est toujours renseigné.
create function private.is_trusted() returns boolean
language sql stable set search_path = ''
as $$
  select coalesce(
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role') = 'service_role',
    true
  );
$$;

create function private.set_updated_at() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create function private.settings() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select data from public.settings where id = 1;
$$;

create function private.next_counter(p_name text) returns bigint
language sql security definer set search_path = ''
as $$
  -- Le verrou de ligne est tenu jusqu'à la fin de la transaction : pas de trou possible.
  insert into public.counters as c (name, value) values (p_name, 1)
  on conflict (name) do update set value = c.value + 1
  returning value;
$$;

create function private.enqueue_email(
  p_template text, p_to text, p_order_id uuid, p_data jsonb, p_dedupe_key text
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.email_outbox (template, to_email, order_id, data, dedupe_key)
  values (p_template, p_to, p_order_id, coalesce(p_data, '{}'), p_dedupe_key)
  on conflict (dedupe_key) do nothing;
$$;

create function private.add_order_event(
  p_order_id uuid, p_type text, p_message text, p_data jsonb default null,
  p_visibility text default 'customer'
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.order_events (order_id, type, message, data, visibility, actor)
  values (p_order_id, p_type, p_message, p_data, p_visibility, (select auth.uid()));
$$;

-- Fin de journée (23 h 59 min 59 s, heure de Paris) dans p_days jours.
create function private.reservation_deadline(p_days int, p_from timestamptz default now())
returns timestamptz
language sql stable set search_path = ''
as $$
  select ((((p_from at time zone 'Europe/Paris')::date + p_days + 1)::timestamp
           - interval '1 second') at time zone 'Europe/Paris');
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'artists', 'categories', 'artworks', 'artwork_images', 'orders', 'gift_cards',
    'reviews', 'home_sections', 'menus', 'pages', 'faq', 'settings'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function private.set_updated_at()', t);
  end loop;
end;
$$;

-- Profil créé automatiquement à l'inscription.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Recherche plein texte française, insensible aux accents.
create function private.artworks_search_update() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_artist text;
begin
  select name into v_artist from public.artists where id = new.artist_id;
  new.search :=
    setweight(to_tsvector('french', extensions.unaccent(coalesce(new.title, ''))), 'A') ||
    setweight(to_tsvector('french', extensions.unaccent(coalesce(v_artist, ''))), 'A') ||
    setweight(to_tsvector('french', extensions.unaccent(
      concat_ws(' ', new.technique, new.support, new.style, new.subject, new.type_label))), 'B') ||
    setweight(to_tsvector('french', extensions.unaccent(array_to_string(new.tags, ' '))), 'C');
  return new;
end;
$$;
create trigger artworks_search before insert or update of
  title, artist_id, technique, support, style, subject, type_label, tags
  on public.artworks for each row execute function private.artworks_search_update();

create function private.artists_name_changed() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.artworks set title = title where artist_id = new.id;
  return new;
end;
$$;
create trigger artists_name_changed after update of name on public.artists
  for each row when (old.name is distinct from new.name)
  execute function private.artists_name_changed();

-- ---------------------------------------------------------------------------
-- Droits d'exécution des fonctions privées
-- ---------------------------------------------------------------------------
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- RLS : activée partout. Sans politique = accès refusé (sauf service_role).
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Profils : chacun lit et modifie le sien (sauf le rôle) ; l'admin lit tout.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (first_name, last_name, phone) on public.profiles to authenticated;

-- Catalogue : lecture publique des œuvres en vente, réservées ou vendues.
create policy artworks_public_read on public.artworks for select to anon, authenticated
  using (status in ('available', 'reserved', 'sold') or (select private.is_admin()));
create policy artwork_images_public_read on public.artwork_images for select to anon, authenticated
  using (exists (
    select 1 from public.artworks a
    where a.id = artwork_id and (a.status in ('available', 'reserved', 'sold') or (select private.is_admin()))
  ));
create policy artists_public_read on public.artists for select to anon, authenticated using (true);
create policy categories_public_read on public.categories for select to anon, authenticated
  using (visible or (select private.is_admin()));
create policy artwork_categories_public_read on public.artwork_categories for select to anon, authenticated
  using (true);

-- Contenu public.
create policy reviews_public_read on public.reviews for select to anon, authenticated
  using (published or (select private.is_admin()));
create policy home_sections_public_read on public.home_sections for select to anon, authenticated
  using (enabled or (select private.is_admin()));
create policy menus_public_read on public.menus for select to anon, authenticated using (true);
create policy pages_public_read on public.pages for select to anon, authenticated using (true);
create policy faq_public_read on public.faq for select to anon, authenticated using (true);

-- Écriture admin sur les tables de contenu et de catalogue.
do $$
declare t text;
begin
  foreach t in array array[
    'artists', 'categories', 'artworks', 'artwork_images', 'artwork_categories', 'reviews',
    'home_sections', 'menus', 'pages', 'faq', 'gift_cards'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated
         using ((select private.is_admin())) with check ((select private.is_admin()))',
      t || '_admin_write', t);
  end loop;
end;
$$;

-- Commandes : le client lit les siennes ; l'admin lit tout. Aucune écriture directe (RPC).
create policy orders_select on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy order_items_select on public.order_items for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and (o.user_id = (select auth.uid()) or (select private.is_admin()))
  ));
create policy order_events_select on public.order_events for select to authenticated
  using (
    (select private.is_admin())
    or (visibility = 'customer' and exists (
      select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())
    ))
  );

-- Tables réservées à l'admin (lecture) ; écriture par RPC ou serveur.
do $$
declare t text;
begin
  foreach t in array array[
    'order_notes', 'payments', 'withdrawals', 'artist_follows', 'availability_alerts',
    'newsletter_subscribers', 'audit_log', 'page_views', 'settings'
  ] loop
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select private.is_admin()))',
      t || '_admin_read', t);
  end loop;
end;
$$;

-- Favoris : chacun gère les siens.
create policy wishlists_own on public.wishlists for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- email_outbox, counters : aucune politique (service_role uniquement).

-- ---------------------------------------------------------------------------
-- Vues publiques (security_invoker : la RLS de l'appelant s'applique)
-- ---------------------------------------------------------------------------
create view public.v_artworks_public with (security_invoker = true) as
select
  a.id, a.slug, a.title, a.artist_id, ar.name as artist_name, ar.slug as artist_slug,
  a.catalogue_id, c.slug as catalogue_slug, a.kind, a.edition_size, a.edition_number, a.stock,
  a.type_label, a.technique, a.support, a.signature, a.style, a.subject, a.colors,
  a.width_cm, a.height_cm, a.depth_cm, a.format, a.orientation,
  a.price_cents, a.compare_at_cents, a.reference, a.tags,
  a.status, a.reserved_until, a.published_at,
  img1.path as image_path, img1.width as image_width, img1.height as image_height, img1.alt as image_alt,
  img2.path as image2_path
from public.artworks a
join public.artists ar on ar.id = a.artist_id
join public.categories c on c.id = a.catalogue_id
left join lateral (
  select i.path, i.width, i.height, i.alt from public.artwork_images i
  where i.artwork_id = a.id order by i.position limit 1
) img1 on true
left join lateral (
  select i.path from public.artwork_images i
  where i.artwork_id = a.id order by i.position offset 1 limit 1
) img2 on true
where a.status in ('available', 'reserved', 'sold');

create view public.v_category_counts with (security_invoker = true) as
select c.id as category_id, c.slug,
  count(distinct a.id) filter (where a.status = 'available') as available_count,
  count(distinct a.id) as total_count
from public.categories c
left join public.artwork_categories ac on ac.category_id = c.id
left join public.artworks a
  on (a.id = ac.artwork_id or a.catalogue_id = c.id) and a.status in ('available', 'reserved', 'sold')
group by c.id, c.slug;
