-- Art Éclat — 8 : formats de tirage (photographies), décision D14
-- Une œuvre peut être proposée en plusieurs formats, chacun avec son prix. Le stock reste porté
-- par l'œuvre (exemplaires restants de l'édition, tous formats confondus).
-- artworks.price_cents = prix du plus petit format (« à partir de »).

create table public.artwork_variants (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks on delete cascade,
  label text not null, -- ex. « 40 × 60 cm, tirage sur aluminium »
  width_cm numeric check (width_cm is null or width_cm > 0),
  height_cm numeric check (height_cm is null or height_cm > 0),
  finish text, -- ex. « aluminium »
  price_cents int not null check (price_cents >= 0),
  sku text,
  position int not null default 0,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (artwork_id, label)
);
create index artwork_variants_artwork_idx on public.artwork_variants (artwork_id, position);

create trigger set_updated_at before update on public.artwork_variants
  for each row execute function private.set_updated_at();

alter table public.artwork_variants enable row level security;

create policy artwork_variants_public_read on public.artwork_variants for select to anon, authenticated
  using (exists (
    select 1 from public.artworks a
    where a.id = artwork_id and (a.status in ('available', 'reserved', 'sold') or (select private.is_admin()))
  ));
create policy artwork_variants_admin_write on public.artwork_variants for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Format retenu dans la commande (le libellé et le prix sont aussi figés dans snapshot).
alter table public.order_items
  add column variant_id uuid references public.artwork_variants on delete set null;
create index order_items_variant_idx on public.order_items (variant_id) where variant_id is not null;

-- ---------------------------------------------------------------------------
-- create_order : accepte un format par ligne.
-- p_cart : [{"artwork_id": uuid, "variant_id": uuid?, "quantity": int}]
-- Une œuvre qui a des formats actifs exige un variant_id ; le prix est celui du format.
-- ---------------------------------------------------------------------------
create or replace function public.create_order(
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
  v_price int;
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

  select count(distinct ((e ->> 'artwork_id'), coalesce(e ->> 'variant_id', '')))
    into v_requested from jsonb_array_elements(p_cart) e;

  -- Verrouillage des œuvres dans un ordre stable (pas d'interblocage entre commandes).
  -- total_qty : quantité demandée pour l'œuvre, tous formats confondus (stock partagé).
  for r in
    select a.id, a.kind, a.status, a.stock, a.price_cents, a.title, a.slug, a.reference,
           a.type_label, a.technique, a.support, a.width_cm, a.height_cm, a.depth_cm,
           a.edition_size, a.edition_number, a.certificate_number,
           ar.name as artist_name, cat.slug as catalogue_slug, c.qty, c.total_qty, c.lines_for_artwork,
           c.variant_id, v.id as v_id, v.label as v_label, v.price_cents as v_price,
           v.enabled as v_enabled, v.width_cm as v_width, v.height_cm as v_height,
           exists (select 1 from public.artwork_variants x
                   where x.artwork_id = a.id and x.enabled) as has_variants,
           (select i.path from public.artwork_images i where i.artwork_id = a.id
            order by i.position limit 1) as image_path
    from (
      select g.*, sum(g.qty) over (partition by g.artwork_id) as total_qty,
             count(*) over (partition by g.artwork_id) as lines_for_artwork
      from (
        select (e ->> 'artwork_id')::uuid as artwork_id,
               nullif(e ->> 'variant_id', '')::uuid as variant_id,
               sum(greatest(coalesce((e ->> 'quantity')::int, 1), 1))::int as qty
        from jsonb_array_elements(p_cart) e group by 1, 2
      ) g
    ) c
    join public.artworks a on a.id = c.artwork_id
    join public.artists ar on ar.id = a.artist_id
    join public.categories cat on cat.id = a.catalogue_id
    left join public.artwork_variants v on v.id = c.variant_id and v.artwork_id = a.id
    order by a.id, c.variant_id nulls first
    for update of a
  loop
    v_found := v_found + 1;

    if r.variant_id is not null and r.v_id is null then
      raise exception 'variant_not_found' using errcode = 'P0002';
    end if;
    if r.variant_id is null and r.has_variants then
      raise exception 'variant_required' using errcode = '22023';
    end if;

    v_qty := case when r.kind = 'unique' then 1 else r.qty end;

    if r.status <> 'available'
       or (r.kind = 'unique' and r.lines_for_artwork > 1)
       or (r.kind = 'edition' and r.total_qty > r.stock)
       or (r.v_id is not null and not r.v_enabled) then
      v_unavailable := v_unavailable || jsonb_build_object(
        'artwork_id', r.id, 'variant_id', r.v_id, 'title', r.title, 'artist', r.artist_name,
        'status', r.status);
      continue;
    end if;

    v_price := coalesce(r.v_price, r.price_cents);
    v_subtotal := v_subtotal + v_price * v_qty;
    v_shipping := greatest(v_shipping, coalesce((v_rules ->> r.catalogue_slug)::int, v_base_shipping));
    v_lines := v_lines || jsonb_build_object(
      'artwork_id', r.id, 'variant_id', r.v_id, 'kind', r.kind, 'quantity', v_qty,
      'unit_price_cents', v_price,
      'snapshot', jsonb_build_object(
        'title', r.title, 'slug', r.slug, 'artist', r.artist_name, 'reference', r.reference,
        'type_label', r.type_label, 'technique', r.technique, 'support', r.support,
        'width_cm', coalesce(r.v_width, r.width_cm), 'height_cm', coalesce(r.v_height, r.height_cm),
        'depth_cm', case when r.v_id is null then r.depth_cm end,
        'variant_label', r.v_label,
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
    insert into public.order_items (order_id, artwork_id, variant_id, quantity, unit_price_cents, snapshot)
    values (v_order.id, (l ->> 'artwork_id')::uuid, nullif(l ->> 'variant_id', '')::uuid,
            (l ->> 'quantity')::int, (l ->> 'unit_price_cents')::int, l -> 'snapshot');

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

revoke all on function public.create_order(jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
