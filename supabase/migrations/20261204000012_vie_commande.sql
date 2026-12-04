-- Art Éclat — 12 : vie de la commande (spec 12.8, 12.9, 14.3, 15, 16.3, 19 ; phase 8)
-- Actions de l'administrateur (préparation, expédition, livraison, prolongation, relance,
-- remboursement, réactivation, notes), rattachement des commandes au compte client, résumé
-- quotidien des artistes suivis (e-mail 13) et planification (pg_cron : offre Vercel gratuite).
-- Erreurs métier : code texte stable dans le message, traduit par l'application.

-- ---------------------------------------------------------------------------
-- Colonnes
-- ---------------------------------------------------------------------------
alter table public.orders
  add column refunded_cents int not null default 0 check (refunded_cents >= 0),
  add column refunded_at timestamptz,
  add column certificate_paths jsonb; -- { "<index de ligne>": "commandes/…/certificat-….pdf" }

alter table public.artist_follows
  add column last_notified_at timestamptz;
update public.artist_follows set last_notified_at = created_at where last_notified_at is null;
alter table public.artist_follows alter column last_notified_at set default now();

-- ---------------------------------------------------------------------------
-- Utilitaires
-- ---------------------------------------------------------------------------
-- Réservé à l'administrateur connecté ou au serveur (clé secrète).
create function private.require_admin() returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (private.is_admin() or private.is_trusted()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

create function private.audit(p_action text, p_order_id uuid, p_data jsonb default null)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.audit_log (actor, action, entity, entity_id, after)
  values ((select auth.uid()), p_action, 'orders', p_order_id::text, p_data);
$$;

create function private.lock_order(p_order_id uuid) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  return v_order;
end;
$$;

-- ---------------------------------------------------------------------------
-- Préparation, expédition, livraison (16.3)
-- ---------------------------------------------------------------------------
create function public.mark_order_preparing(p_order_id uuid) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare v_order public.orders;
begin
  perform private.require_admin();
  v_order := private.lock_order(p_order_id);
  if v_order.status <> 'paid' then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  update public.orders set status = 'preparing' where id = p_order_id returning * into v_order;
  perform private.add_order_event(p_order_id, 'preparing', 'Votre œuvre est en préparation');
  perform private.audit('order.preparing', p_order_id);
  return v_order;
end;
$$;

create function public.ship_order(
  p_order_id uuid, p_carrier text, p_tracking_number text, p_tracking_url text default null
) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare v_order public.orders;
begin
  perform private.require_admin();
  if coalesce(trim(p_carrier), '') = '' or coalesce(trim(p_tracking_number), '') = '' then
    raise exception 'missing_tracking' using errcode = '22023';
  end if;
  if p_tracking_url is not null and trim(p_tracking_url) <> ''
     and trim(p_tracking_url) !~* '^https?://' then
    raise exception 'invalid_tracking_url' using errcode = '22023';
  end if;
  v_order := private.lock_order(p_order_id);
  if v_order.status not in ('paid', 'preparing') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  update public.orders set
    status = 'shipped', shipped_at = now(), carrier = trim(p_carrier),
    tracking_number = trim(p_tracking_number), tracking_url = nullif(trim(p_tracking_url), '')
  where id = p_order_id returning * into v_order;
  perform private.add_order_event(p_order_id, 'shipped', 'Votre œuvre est en route',
    jsonb_build_object('carrier', v_order.carrier, 'tracking_number', v_order.tracking_number,
                       'tracking_url', v_order.tracking_url));
  perform private.enqueue_email('order_shipped', v_order.email, p_order_id, '{}',
    'order_shipped:' || p_order_id);
  perform private.audit('order.shipped', p_order_id,
    jsonb_build_object('carrier', v_order.carrier, 'tracking_number', v_order.tracking_number));
  return v_order;
end;
$$;

-- Livrée : l'e-mail 7 (demande d'avis) part 7 jours plus tard (spec 12.2, 19).
create function public.mark_order_delivered(p_order_id uuid, p_delivered_on date default null)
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
  insert into public.email_outbox (template, to_email, order_id, data, dedupe_key, send_after)
  values ('delivered_review', v_order.email, p_order_id, '{}', 'delivered_review:' || p_order_id,
          v_at + interval '7 days')
  on conflict (dedupe_key) do nothing;
  perform private.audit('order.delivered', p_order_id);
  return v_order;
end;
$$;

-- ---------------------------------------------------------------------------
-- Réservation : prolongation et relance manuelle (16.3)
-- ---------------------------------------------------------------------------
create function public.extend_reservation(p_order_id uuid, p_days int) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  r record;
begin
  perform private.require_admin();
  if p_days is null or p_days < 1 or p_days > 30 then
    raise exception 'invalid_days' using errcode = '22023';
  end if;
  v_order := private.lock_order(p_order_id);
  if v_order.status not in ('pending_payment', 'payment_partial') then
    raise exception 'order_not_awaiting_payment' using errcode = 'P0001';
  end if;
  -- Nouvelle échéance : fin de journée (Paris), p_days jours après l'échéance actuelle.
  update public.orders set
    reserved_until = private.reservation_deadline(p_days, greatest(reserved_until, now())),
    reminder_last_day_sent_at = null
  where id = p_order_id returning * into v_order;
  update public.artworks set reserved_until = v_order.reserved_until
    where reserved_order_id = p_order_id and status = 'reserved';
  for r in select oi.artwork_id from public.order_items oi join public.artworks a on a.id = oi.artwork_id
           where oi.order_id = p_order_id and a.kind = 'edition' loop
    perform private.refresh_edition_status(r.artwork_id);
  end loop;
  perform private.add_order_event(p_order_id, 'reservation_extended', 'Réservation prolongée',
    jsonb_build_object('days', p_days, 'reserved_until', v_order.reserved_until));
  perform private.enqueue_email('reservation_extended', v_order.email, p_order_id,
    jsonb_build_object('reserved_until', v_order.reserved_until),
    'reservation_extended:' || p_order_id || ':' || extract(epoch from v_order.reserved_until)::bigint);
  perform private.audit('order.extend', p_order_id, jsonb_build_object('days', p_days));
  return v_order;
end;
$$;

create function public.send_payment_reminder(p_order_id uuid) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare v_order public.orders;
begin
  perform private.require_admin();
  v_order := private.lock_order(p_order_id);
  if v_order.status not in ('pending_payment', 'payment_partial') then
    raise exception 'order_not_awaiting_payment' using errcode = 'P0001';
  end if;
  perform private.enqueue_email('payment_reminder', v_order.email, p_order_id,
    jsonb_build_object('manual', true),
    'payment_reminder:' || p_order_id || ':' || extract(epoch from now())::bigint);
  perform private.add_order_event(p_order_id, 'reminder_sent', 'Rappel de virement envoyé',
    null, 'internal');
  perform private.audit('order.remind', p_order_id);
  return v_order;
end;
$$;

-- ---------------------------------------------------------------------------
-- Remboursement (rétractation, trop-perçu, annulation après paiement) — e-mail 11
-- ---------------------------------------------------------------------------
create function public.refund_order(
  p_order_id uuid, p_amount_cents int, p_refunded_on date default null,
  p_restock boolean default false, p_note text default null
) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_iban text;
  r record;
begin
  perform private.require_admin();
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;
  v_order := private.lock_order(p_order_id);
  if v_order.status = 'refunded' then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  if v_order.amount_received_cents <= 0 then
    raise exception 'nothing_received' using errcode = 'P0001';
  end if;
  if v_order.refunded_cents + p_amount_cents > v_order.amount_received_cents then
    raise exception 'refund_exceeds_received' using errcode = 'P0001';
  end if;

  select w.iban into v_iban from public.withdrawals w
    where w.order_id = p_order_id and w.iban is not null order by w.created_at desc limit 1;

  -- Rétractation, ou tout ce qui a été reçu est rendu : la commande devient « remboursée ».
  -- Remboursement d'un trop-perçu : la commande garde son statut.
  update public.orders set
    refunded_cents = refunded_cents + p_amount_cents,
    refunded_at = coalesce(p_refunded_on::timestamptz, now()),
    status = case
      when status = 'withdrawal_requested'
        or refunded_cents + p_amount_cents >= amount_received_cents
        then 'refunded'::public.order_status
      else status end
  where id = p_order_id returning * into v_order;

  -- Œuvre retournée et vérifiée : remise en vente si l'administrateur le demande.
  if p_restock then
    for r in select oi.artwork_id, oi.quantity, a.kind, a.status from public.order_items oi
             join public.artworks a on a.id = oi.artwork_id where oi.order_id = p_order_id loop
      if r.kind = 'unique' and r.status = 'sold' then
        update public.artworks set status = 'available', reserved_until = null, reserved_order_id = null
          where id = r.artwork_id;
      elsif r.kind = 'edition' and v_order.paid_at is not null then
        update public.artworks set stock = stock + r.quantity where id = r.artwork_id;
        perform private.refresh_edition_status(r.artwork_id);
      end if;
    end loop;
  end if;

  perform private.add_order_event(p_order_id, 'refunded', 'Remboursement effectué',
    jsonb_build_object('amount_cents', p_amount_cents, 'refunded_on', coalesce(p_refunded_on, current_date)));
  if coalesce(trim(p_note), '') <> '' then
    insert into public.order_notes (order_id, body, author)
    values (p_order_id, 'Remboursement : ' || trim(p_note), (select auth.uid()));
  end if;
  perform private.enqueue_email('refund_done', v_order.email, p_order_id,
    jsonb_build_object('amount_cents', p_amount_cents,
                       'refunded_on', coalesce(p_refunded_on, current_date),
                       'iban_masked', case when v_iban is null then null else private.mask_iban(v_iban) end),
    'refund_done:' || p_order_id || ':' || v_order.refunded_cents);
  perform private.audit('order.refund', p_order_id,
    jsonb_build_object('amount_cents', p_amount_cents, 'restock', p_restock));
  return v_order;
end;
$$;

-- ---------------------------------------------------------------------------
-- Réactivation (12.9) : virement reçu après l'annulation automatique, œuvres encore disponibles.
-- La commande repart en attente, réservée 3 jours ; l'admin confirme ensuite le paiement.
-- ---------------------------------------------------------------------------
create function public.reactivate_order(p_order_id uuid) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_days int := coalesce((private.settings() -> 'shop' ->> 'partial_payment_extension_days')::int, 3);
  v_until timestamptz;
  v_missing int;
  r record;
begin
  perform private.require_admin();
  v_order := private.lock_order(p_order_id);
  if v_order.status <> 'cancelled' then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;

  -- Verrou des œuvres, puis contrôle de disponibilité (même règle que create_order).
  perform 1 from public.artworks a join public.order_items oi on oi.artwork_id = a.id
    where oi.order_id = p_order_id order by a.id for update of a;
  select count(*) into v_missing from public.order_items oi
    left join public.artworks a on a.id = oi.artwork_id
    where oi.order_id = p_order_id and (
      a.id is null
      or (a.kind = 'unique' and a.status <> 'available')
      or (a.kind = 'edition' and (a.status in ('draft', 'hidden') or a.stock < oi.quantity)));
  if v_missing > 0 then
    raise exception 'artwork_unavailable' using errcode = 'P0001';
  end if;

  if v_order.gift_card_code is not null and v_order.discount_cents > 0 then
    update public.gift_cards set balance_cents = balance_cents - v_order.discount_cents
      where code = v_order.gift_card_code and balance_cents >= v_order.discount_cents;
    if not found then
      raise exception 'invalid_gift_card' using errcode = 'P0001';
    end if;
  end if;

  v_until := private.reservation_deadline(v_days);
  update public.orders set
    status = case when amount_received_cents > 0 then 'payment_partial'::public.order_status
                  else 'pending_payment'::public.order_status end,
    reserved_until = v_until, cancelled_at = null, cancel_reason = null,
    reminder_48h_sent_at = coalesce(reminder_48h_sent_at, now()),
    reminder_last_day_sent_at = null
  where id = p_order_id returning * into v_order;

  for r in select oi.artwork_id, oi.quantity, a.kind from public.order_items oi
           join public.artworks a on a.id = oi.artwork_id where oi.order_id = p_order_id loop
    if r.kind = 'unique' then
      update public.artworks set status = 'reserved', reserved_until = v_until, reserved_order_id = p_order_id
        where id = r.artwork_id;
    else
      update public.artworks set stock = stock - r.quantity where id = r.artwork_id;
      perform private.refresh_edition_status(r.artwork_id);
    end if;
  end loop;

  perform private.add_order_event(p_order_id, 'reactivated', 'Commande réactivée',
    jsonb_build_object('reserved_until', v_until));
  perform private.audit('order.reactivate', p_order_id);
  return v_order;
end;
$$;

create function public.add_order_note(p_order_id uuid, p_body text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  if coalesce(trim(p_body), '') = '' or length(p_body) > 4000 then
    raise exception 'invalid_note' using errcode = '22023';
  end if;
  perform private.lock_order(p_order_id);
  insert into public.order_notes (order_id, body, author) values (p_order_id, trim(p_body), (select auth.uid()));
end;
$$;

-- ---------------------------------------------------------------------------
-- Espace client (15) : rattache au compte les commandes et abonnements passés avec la même
-- adresse e-mail. Appelée après la connexion par lien magique (adresse vérifiée).
-- ---------------------------------------------------------------------------
create function public.claim_my_orders() returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_count int;
begin
  if v_uid is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select lower(email) into v_email from auth.users
    where id = v_uid and email_confirmed_at is not null;
  if v_email is null then
    return 0;
  end if;
  update public.orders set user_id = v_uid where user_id is null and lower(email) = v_email;
  get diagnostics v_count = row_count;
  update public.artist_follows set user_id = v_uid where user_id is null and lower(email) = v_email;
  return v_count;
end;
$$;

-- Le client lit ses abonnements aux artistes et peut s'en désabonner.
create policy artist_follows_own_read on public.artist_follows for select to authenticated
  using (user_id = (select auth.uid()));
create policy artist_follows_own_delete on public.artist_follows for delete to authenticated
  using (user_id = (select auth.uid()));
grant delete on public.artist_follows to authenticated;

-- ---------------------------------------------------------------------------
-- E-mail 13 : nouvelles œuvres des artistes suivis, une fois par jour au plus.
-- ---------------------------------------------------------------------------
create function public.queue_artist_digests(p_now timestamptz default now()) returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_count int := 0;
  r record;
begin
  if not private.is_trusted() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  for r in
    select f.email, f.artist_id, ar.name as artist_name,
           (select jsonb_agg(x.id order by x.published_at desc) from (
              select a.id, a.published_at from public.artworks a
              where a.artist_id = f.artist_id and a.status = 'available'
                and a.published_at > coalesce(f.last_notified_at, f.created_at)
                and a.published_at <= p_now
              order by a.published_at desc limit 4) x) as artwork_ids
    from public.artist_follows f
    join public.artists ar on ar.id = f.artist_id
    where coalesce(f.last_notified_at, f.created_at) <= p_now - interval '20 hours'
  loop
    continue when r.artwork_ids is null;
    perform private.enqueue_email('artist_new_artworks', r.email, null,
      jsonb_build_object('artist_id', r.artist_id, 'artist_name', r.artist_name,
                         'artwork_ids', r.artwork_ids),
      'artist_new_artworks:' || r.artist_id || ':' || lower(r.email) || ':' ||
        to_char(p_now at time zone 'Europe/Paris', 'YYYY-MM-DD'));
    update public.artist_follows set last_notified_at = p_now
      where email = r.email and artist_id = r.artist_id;
    v_count := v_count + 1;
  end loop;
  return v_count;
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
    'public.mark_order_preparing(uuid)',
    'public.ship_order(uuid, text, text, text)',
    'public.mark_order_delivered(uuid, date)',
    'public.extend_reservation(uuid, int)',
    'public.send_payment_reminder(uuid)',
    'public.refund_order(uuid, int, date, boolean, text)',
    'public.reactivate_order(uuid)',
    'public.add_order_note(uuid, text)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;

revoke all on function public.claim_my_orders() from public, anon;
grant execute on function public.claim_my_orders() to authenticated;
revoke all on function public.queue_artist_digests(timestamptz) from public, anon, authenticated;
grant execute on function public.queue_artist_digests(timestamptz) to service_role;

-- ---------------------------------------------------------------------------
-- Planification (pg_cron) — l'offre Vercel gratuite ne lance qu'une tâche par jour.
-- - toutes les heures (à la minute 5) : expirations et relances (12.9), par le site s'il est
--   en ligne (cache du catalogue rafraîchi), sinon directement dans la base ;
-- - chaque jour à 7 h UTC : résumé des artistes suivis (e-mail 13) ;
-- - toutes les 5 minutes : envoi de la file d'e-mails par le site (`/api/cron/emails`), si les
--   secrets `site_url` et `cron_secret` sont enregistrés dans Supabase Vault (docs/DECISIONS.md D58).
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create function private.call_site_cron(p_path text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'site_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then
    return; -- site pas encore en ligne : les e-mails attendent dans la file
  end if;
  perform net.http_post(
    url := rtrim(v_url, '/') || p_path,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret,
                                  'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000);
end;
$$;
revoke all on function private.call_site_cron(text) from public, anon, authenticated;

-- Site en ligne : la route `/api/cron/reservations` traite les échéances ET rafraîchit le cache
-- du catalogue (œuvres remises en vente). Sinon, traitement direct dans la base.
create function private.run_reservations() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from vault.decrypted_secrets where name in ('site_url', 'cron_secret')
             having count(*) = 2) then
    perform private.call_site_cron('/api/cron/reservations');
  else
    perform public.process_reservations();
  end if;
end;
$$;
revoke all on function private.run_reservations() from public, anon, authenticated;

select cron.schedule('art-eclat-reservations', '5 * * * *',
  $$select private.run_reservations();$$);
select cron.schedule('art-eclat-artistes-suivis', '0 7 * * *',
  $$select public.queue_artist_digests();$$);
select cron.schedule('art-eclat-emails', '*/5 * * * *',
  $$select private.call_site_cron('/api/cron/emails');$$);
