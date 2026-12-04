-- Art Éclat — 4/6 : cycle de vie des commandes (spec 12.5, 12.8, 12.9, 14.3, 17.1)
-- Erreurs métier : exceptions avec un code texte stable dans le message (ex. 'artwork_unavailable'),
-- traduit en français par l'application.

-- ---------------------------------------------------------------------------
-- Disponibilité des œuvres
-- ---------------------------------------------------------------------------

-- Éditions : statut déduit du stock et des commandes en attente.
create function private.refresh_edition_status(p_artwork_id uuid) returns void
language sql security definer set search_path = ''
as $$
  update public.artworks a set
    status = case
      when a.stock > 0 then 'available'::public.artwork_status
      when exists (
        select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
        where oi.artwork_id = a.id and o.status in ('pending_payment', 'payment_partial')
      ) then 'reserved'::public.artwork_status
      else 'sold'::public.artwork_status
    end,
    reserved_until = case when a.stock > 0 then null else (
      select max(o.reserved_until) from public.order_items oi join public.orders o on o.id = oi.order_id
      where oi.artwork_id = a.id and o.status in ('pending_payment', 'payment_partial')
    ) end
  where a.id = p_artwork_id and a.kind = 'edition' and a.status not in ('draft', 'hidden');
$$;

-- Remet en vente les œuvres d'une commande annulée et prévient les inscrits à l'alerte.
create function private.release_order_items(p_order_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  for r in
    select oi.artwork_id, oi.quantity, a.kind, a.title, a.slug
    from public.order_items oi join public.artworks a on a.id = oi.artwork_id
    where oi.order_id = p_order_id
    order by oi.artwork_id
  loop
    if r.kind = 'unique' then
      update public.artworks
        set status = 'available', reserved_until = null, reserved_order_id = null
        where id = r.artwork_id and reserved_order_id = p_order_id and status = 'reserved';
      if found then
        perform private.enqueue_email(
          'artwork_available', al.email, null,
          jsonb_build_object('artwork_id', r.artwork_id, 'title', r.title, 'slug', r.slug),
          'artwork_available:' || r.artwork_id || ':' || al.email || ':' || p_order_id)
        from public.availability_alerts al
        where al.artwork_id = r.artwork_id and al.notified_at is null;
        update public.availability_alerts set notified_at = now()
          where artwork_id = r.artwork_id and notified_at is null;
      end if;
    else
      update public.artworks set stock = stock + r.quantity where id = r.artwork_id;
      perform private.refresh_edition_status(r.artwork_id);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- create_order (12.5) — appelée par le serveur uniquement (clé secrète)
-- p_cart     : [{"artwork_id": uuid, "quantity": int}]
-- p_customer : {"email","phone","first_name","last_name","user_id"?}
-- p_shipping / p_billing : adresses (objets) ; p_billing null = identique
-- p_meta     : {"accepted_terms": true, "terms_version", "gift_card_code"?, "customer_note"?,
--               "company"?, "marketing"?}
-- ---------------------------------------------------------------------------
create function public.create_order(
  p_cart jsonb, p_customer jsonb, p_shipping jsonb, p_billing jsonb, p_meta jsonb
) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  v_shop jsonb := private.settings() -> 'shop';
  v_base_shipping int := coalesce((v_shop ->> 'shipping_cents')::int, 6000);
  v_rules jsonb := coalesce(v_shop -> 'shipping_rules', '{}'::jsonb);
  v_email text := lower(trim(p_customer ->> 'email'));
  v_year text := to_char(now() at time zone 'Europe/Paris', 'YY');
  v_requested int;
  v_found int := 0;
  v_unavailable jsonb := '[]';
  v_lines jsonb := '[]';
  v_subtotal int := 0;
  v_shipping int := 0;
  v_discount int := 0;
  v_seq bigint;
  v_reserved_until timestamptz;
  v_gift public.gift_cards;
  v_order public.orders;
  v_qty int;
  r record;
  l jsonb;
begin
  if not private.is_trusted() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  if jsonb_typeof(p_shipping) is distinct from 'object' then
    raise exception 'invalid_shipping_address' using errcode = '22023';
  end if;
  if coalesce((p_meta ->> 'accepted_terms')::boolean, false) is not true
     or coalesce(p_meta ->> 'terms_version', '') = '' then
    raise exception 'terms_not_accepted' using errcode = '22023';
  end if;
  if jsonb_typeof(p_cart) is distinct from 'array' or jsonb_array_length(p_cart) = 0 then
    raise exception 'empty_cart' using errcode = '22023';
  end if;

  select count(distinct (e ->> 'artwork_id')) into v_requested from jsonb_array_elements(p_cart) e;

  -- Verrouillage des œuvres dans un ordre stable (pas d'interblocage entre commandes).
  for r in
    select a.id, a.kind, a.status, a.stock, a.price_cents, a.title, a.slug, a.reference,
           a.type_label, a.technique, a.support, a.width_cm, a.height_cm, a.depth_cm,
           a.edition_size, a.edition_number, a.certificate_number,
           ar.name as artist_name, cat.slug as catalogue_slug, c.qty,
           (select i.path from public.artwork_images i where i.artwork_id = a.id
            order by i.position limit 1) as image_path
    from (
      select (e ->> 'artwork_id')::uuid as artwork_id,
             sum(greatest(coalesce((e ->> 'quantity')::int, 1), 1))::int as qty
      from jsonb_array_elements(p_cart) e group by 1
    ) c
    join public.artworks a on a.id = c.artwork_id
    join public.artists ar on ar.id = a.artist_id
    join public.categories cat on cat.id = a.catalogue_id
    order by a.id
    for update of a
  loop
    v_found := v_found + 1;
    v_qty := case when r.kind = 'unique' then 1 else r.qty end;

    if r.status <> 'available' or v_qty > r.stock then
      v_unavailable := v_unavailable || jsonb_build_object(
        'artwork_id', r.id, 'title', r.title, 'artist', r.artist_name, 'status', r.status);
      continue;
    end if;

    v_subtotal := v_subtotal + r.price_cents * v_qty;
    v_shipping := greatest(v_shipping, coalesce((v_rules ->> r.catalogue_slug)::int, v_base_shipping));
    v_lines := v_lines || jsonb_build_object(
      'artwork_id', r.id, 'kind', r.kind, 'quantity', v_qty, 'unit_price_cents', r.price_cents,
      'snapshot', jsonb_build_object(
        'title', r.title, 'slug', r.slug, 'artist', r.artist_name, 'reference', r.reference,
        'type_label', r.type_label, 'technique', r.technique, 'support', r.support,
        'width_cm', r.width_cm, 'height_cm', r.height_cm, 'depth_cm', r.depth_cm,
        'kind', r.kind, 'edition_size', r.edition_size, 'edition_number', r.edition_number,
        'certificate_number', r.certificate_number, 'image_path', r.image_path));
  end loop;

  if v_found < v_requested then
    raise exception 'artwork_not_found' using errcode = 'P0002';
  end if;
  if jsonb_array_length(v_unavailable) > 0 then
    raise exception 'artwork_unavailable' using errcode = 'P0001', detail = v_unavailable::text;
  end if;

  -- Carte cadeau
  if coalesce(p_meta ->> 'gift_card_code', '') <> '' then
    select * into v_gift from public.gift_cards
      where code = upper(trim(p_meta ->> 'gift_card_code')) for update;
    if not found or v_gift.balance_cents <= 0
       or (v_gift.expires_at is not null and v_gift.expires_at < current_date) then
      raise exception 'invalid_gift_card' using errcode = '22023';
    end if;
    v_discount := least(v_gift.balance_cents, v_subtotal + v_shipping);
    update public.gift_cards set balance_cents = balance_cents - v_discount where code = v_gift.code;
  end if;

  v_seq := private.next_counter('order_' || v_year);
  v_reserved_until := private.reservation_deadline(coalesce((v_shop ->> 'reservation_days')::int, 7));

  insert into public.orders (
    number, payment_reference, user_id, email, phone, first_name, last_name,
    shipping_address, billing_address, company, subtotal_cents, shipping_cents, discount_cents,
    total_cents, gift_card_code, reserved_until, customer_note, accepted_terms_at, terms_version,
    marketing
  ) values (
    'AE-' || v_year || '-' || lpad(v_seq::text, 5, '0'),
    'AE' || v_year || lpad(v_seq::text, 5, '0'),
    nullif(p_customer ->> 'user_id', '')::uuid,
    v_email, p_customer ->> 'phone', p_customer ->> 'first_name', p_customer ->> 'last_name',
    p_shipping, coalesce(p_billing, p_shipping), p_meta -> 'company',
    v_subtotal, v_shipping, v_discount, v_subtotal + v_shipping - v_discount,
    case when v_discount > 0 then v_gift.code end,
    v_reserved_until, p_meta ->> 'customer_note', now(), p_meta ->> 'terms_version',
    p_meta -> 'marketing'
  ) returning * into v_order;

  for l in select * from jsonb_array_elements(v_lines) loop
    insert into public.order_items (order_id, artwork_id, quantity, unit_price_cents, snapshot)
    values (v_order.id, (l ->> 'artwork_id')::uuid, (l ->> 'quantity')::int,
            (l ->> 'unit_price_cents')::int, l -> 'snapshot');

    if l ->> 'kind' = 'unique' then
      update public.artworks
        set status = 'reserved', reserved_until = v_reserved_until, reserved_order_id = v_order.id
        where id = (l ->> 'artwork_id')::uuid;
    else
      update public.artworks set stock = stock - (l ->> 'quantity')::int
        where id = (l ->> 'artwork_id')::uuid;
      perform private.refresh_edition_status((l ->> 'artwork_id')::uuid);
    end if;
  end loop;

  perform private.add_order_event(v_order.id, 'created', 'Commande créée',
    jsonb_build_object('total_cents', v_order.total_cents, 'reserved_until', v_reserved_until));
  perform private.enqueue_email('order_created', v_order.email, v_order.id, '{}',
    'order_created:' || v_order.id);
  perform private.enqueue_email('admin_new_order', null, v_order.id, '{}',
    'admin_new_order:' || v_order.id);

  return v_order;
end;
$$;

-- ---------------------------------------------------------------------------
-- Annulation
-- ---------------------------------------------------------------------------
create function private.cancel_order_internal(p_order_id uuid, p_reason text)
returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_order.status not in ('pending_payment', 'payment_partial') then
    raise exception 'order_not_cancellable' using errcode = 'P0001';
  end if;

  update public.orders
    set status = 'cancelled', cancelled_at = now(), cancel_reason = p_reason
    where id = p_order_id returning * into v_order;

  perform private.release_order_items(p_order_id);

  if v_order.gift_card_code is not null and v_order.discount_cents > 0 then
    update public.gift_cards set balance_cents = balance_cents + v_order.discount_cents
      where code = v_order.gift_card_code;
  end if;

  perform private.add_order_event(p_order_id, 'cancelled',
    case p_reason when 'expired' then 'Réservation expirée : commande annulée'
                  when 'withdrawal' then 'Rétractation : commande annulée'
                  else 'Commande annulée' end,
    jsonb_build_object('reason', p_reason, 'amount_received_cents', v_order.amount_received_cents));

  if v_order.amount_received_cents > 0 then
    perform private.add_order_event(p_order_id, 'refund_due',
      'Remboursement à effectuer', jsonb_build_object('amount_cents', v_order.amount_received_cents),
      'internal');
  end if;

  perform private.enqueue_email(
    case when p_reason = 'expired' then 'reservation_expired' else 'order_cancelled' end,
    v_order.email, p_order_id, jsonb_build_object('reason', p_reason),
    'cancelled:' || p_order_id);

  return v_order;
end;
$$;

-- Admin (tout motif), client propriétaire (commande non payée), ou serveur.
create function public.cancel_order(p_order_id uuid, p_reason text default null)
returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare v_owner uuid;
begin
  if private.is_trusted() or private.is_admin() then
    return private.cancel_order_internal(p_order_id, coalesce(nullif(p_reason, ''), 'admin'));
  end if;
  select user_id into v_owner from public.orders where id = p_order_id;
  if v_owner is null or v_owner <> (select auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return private.cancel_order_internal(p_order_id, 'customer');
end;
$$;

-- ---------------------------------------------------------------------------
-- confirm_payment (12.8) — admin
-- ---------------------------------------------------------------------------
create function public.confirm_payment(
  p_order_id uuid, p_amount_cents int, p_received_on date,
  p_transfer_type text default 'classique', p_note text default null
) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_received int;
  v_extension int := coalesce((private.settings() -> 'shop' ->> 'partial_payment_extension_days')::int, 3);
  r record;
begin
  if not (private.is_admin() or private.is_trusted()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'invalid_amount' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_order.status not in ('pending_payment', 'payment_partial') then
    raise exception 'order_not_awaiting_payment' using errcode = 'P0001';
  end if;

  insert into public.payments (order_id, amount_cents, received_on, transfer_type, note, created_by)
  values (p_order_id, p_amount_cents, coalesce(p_received_on, current_date),
          p_transfer_type, p_note, (select auth.uid()));

  v_received := v_order.amount_received_cents + p_amount_cents;

  if v_received >= v_order.total_cents then
    update public.orders set
      status = 'paid', paid_at = now(), amount_received_cents = v_received,
      invoice_number = 'FA-' || lpad(private.next_counter('invoice')::text, 6, '0')
    where id = p_order_id returning * into v_order;

    for r in select oi.artwork_id, a.kind from public.order_items oi
             join public.artworks a on a.id = oi.artwork_id where oi.order_id = p_order_id loop
      if r.kind = 'unique' then
        update public.artworks set status = 'sold', reserved_until = null where id = r.artwork_id;
      else
        perform private.refresh_edition_status(r.artwork_id);
      end if;
    end loop;

    perform private.add_order_event(p_order_id, 'paid', 'Paiement reçu',
      jsonb_build_object('amount_cents', p_amount_cents, 'invoice_number', v_order.invoice_number));
    perform private.enqueue_email('payment_received', v_order.email, p_order_id, '{}',
      'payment_received:' || p_order_id);

    if v_received > v_order.total_cents then
      perform private.add_order_event(p_order_id, 'overpayment', 'Trop-perçu à rembourser',
        jsonb_build_object('excess_cents', v_received - v_order.total_cents), 'internal');
      perform private.enqueue_email('admin_overpayment', null, p_order_id,
        jsonb_build_object('excess_cents', v_received - v_order.total_cents),
        'admin_overpayment:' || p_order_id);
    end if;
  else
    update public.orders set
      status = 'payment_partial', amount_received_cents = v_received,
      reserved_until = greatest(reserved_until, now()) + make_interval(days => v_extension)
    where id = p_order_id returning * into v_order;

    update public.artworks set reserved_until = v_order.reserved_until
      where reserved_order_id = p_order_id and status = 'reserved';
    for r in select oi.artwork_id from public.order_items oi join public.artworks a on a.id = oi.artwork_id
             where oi.order_id = p_order_id and a.kind = 'edition' loop
      perform private.refresh_edition_status(r.artwork_id);
    end loop;

    perform private.add_order_event(p_order_id, 'payment_partial', 'Paiement partiel reçu',
      jsonb_build_object('amount_cents', p_amount_cents,
                         'remaining_cents', v_order.total_cents - v_received,
                         'reserved_until', v_order.reserved_until));
    perform private.enqueue_email('payment_partial', v_order.email, p_order_id,
      jsonb_build_object('remaining_cents', v_order.total_cents - v_received),
      'payment_partial:' || p_order_id || ':' || v_received);
  end if;

  return v_order;
end;
$$;

-- ---------------------------------------------------------------------------
-- process_reservations (12.9) — tâche planifiée (serveur). p_now : pour les tests.
-- ---------------------------------------------------------------------------
create function public.process_reservations(p_now timestamptz default now())
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_shop jsonb := private.settings() -> 'shop';
  v_hours int := coalesce((v_shop ->> 'reminder_after_hours')::int, 48);
  v_expired int := 0;
  v_reminded int := 0;
  v_last_day int := 0;
  r record;
begin
  if not private.is_trusted() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- 1. Expiration
  for r in select id from public.orders
           where status in ('pending_payment', 'payment_partial') and reserved_until < p_now
           order by id for update skip locked loop
    perform private.cancel_order_internal(r.id, 'expired');
    v_expired := v_expired + 1;
  end loop;

  -- 2. Relance après 48 h sans paiement (une seule fois)
  for r in select id, email from public.orders
           where status = 'pending_payment' and reminder_48h_sent_at is null
             and created_at <= p_now - make_interval(hours => v_hours)
             and reserved_until - p_now > interval '24 hours' loop
    perform private.enqueue_email('payment_reminder', r.email, r.id, '{}', 'payment_reminder:' || r.id);
    update public.orders set reminder_48h_sent_at = p_now where id = r.id;
    v_reminded := v_reminded + 1;
  end loop;

  -- 3. Veille de l'échéance (une seule fois)
  for r in select id, email from public.orders
           where status in ('pending_payment', 'payment_partial') and reminder_last_day_sent_at is null
             and reserved_until > p_now and reserved_until - p_now <= interval '24 hours' loop
    perform private.enqueue_email('reservation_last_day', r.email, r.id, '{}',
      'reservation_last_day:' || r.id);
    update public.orders set reminder_last_day_sent_at = p_now where id = r.id;
    v_last_day := v_last_day + 1;
  end loop;

  return jsonb_build_object('expired', v_expired, 'reminded_48h', v_reminded, 'last_day', v_last_day);
end;
$$;

-- ---------------------------------------------------------------------------
-- request_withdrawal (14.3) — fonction de rétractation en ligne (serveur)
-- ---------------------------------------------------------------------------
create function public.request_withdrawal(
  p_order_number text, p_email text, p_first_name text, p_last_name text,
  p_iban text default null, p_ip inet default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_days int := coalesce((private.settings() -> 'shop' ->> 'withdrawal_days')::int, 14);
  v_withdrawal public.withdrawals;
  v_declaration text;
begin
  if not private.is_trusted() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if coalesce(trim(p_first_name), '') = '' or coalesce(trim(p_last_name), '') = '' then
    raise exception 'missing_identity' using errcode = '22023';
  end if;

  select * into v_order from public.orders
    where number = upper(trim(p_order_number)) and lower(email) = lower(trim(p_email))
    for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_order.status in ('cancelled', 'refunded', 'withdrawal_requested') then
    raise exception 'withdrawal_not_applicable' using errcode = 'P0001';
  end if;
  if v_order.delivered_at is not null and now() > v_order.delivered_at + make_interval(days => v_days) then
    raise exception 'withdrawal_period_expired' using errcode = 'P0001';
  end if;

  v_declaration := format(
    'Je soussigné(e) %s %s notifie par la présente ma rétractation du contrat portant sur la commande %s.',
    trim(p_first_name), trim(p_last_name), v_order.number);

  insert into public.withdrawals (order_id, first_name, last_name, email, iban, declaration, ip, acknowledged_at)
  values (v_order.id, trim(p_first_name), trim(p_last_name), lower(trim(p_email)),
          nullif(regexp_replace(upper(coalesce(p_iban, '')), '\s', '', 'g'), ''), v_declaration, p_ip, now())
  returning * into v_withdrawal;

  if v_order.status in ('pending_payment', 'payment_partial') then
    v_order := private.cancel_order_internal(v_order.id, 'withdrawal');
  else
    update public.orders set status = 'withdrawal_requested' where id = v_order.id returning * into v_order;
    perform private.add_order_event(v_order.id, 'withdrawal_requested', 'Rétractation demandée');
  end if;

  perform private.enqueue_email('withdrawal_ack', v_withdrawal.email, v_order.id,
    jsonb_build_object('withdrawal_id', v_withdrawal.id), 'withdrawal_ack:' || v_withdrawal.id);
  perform private.enqueue_email('admin_withdrawal', null, v_order.id,
    jsonb_build_object('withdrawal_id', v_withdrawal.id), 'admin_withdrawal:' || v_withdrawal.id);

  return jsonb_build_object(
    'withdrawal_id', v_withdrawal.id, 'order_number', v_order.number, 'status', v_order.status,
    'declaration', v_declaration, 'created_at', v_withdrawal.created_at, 'email', v_withdrawal.email);
end;
$$;

-- ---------------------------------------------------------------------------
-- Droits : par défaut Supabase autorise anon/authenticated à exécuter les fonctions publiques.
-- ---------------------------------------------------------------------------
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated, service_role;

revoke all on function public.create_order(jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.process_reservations(timestamptz) from public, anon, authenticated;
revoke all on function public.request_withdrawal(text, text, text, text, text, inet) from public, anon, authenticated;
revoke all on function public.cancel_order(uuid, text) from public, anon;
revoke all on function public.confirm_payment(uuid, int, date, text, text) from public, anon;

grant execute on function public.create_order(jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
grant execute on function public.process_reservations(timestamptz) to service_role;
grant execute on function public.request_withdrawal(text, text, text, text, text, inet) to service_role;
grant execute on function public.cancel_order(uuid, text) to authenticated, service_role;
grant execute on function public.confirm_payment(uuid, int, date, text, text) to authenticated, service_role;
