-- Art Éclat — tests SQL des fonctions de commande, de l'IBAN et des droits (RLS).
-- À exécuter sur la base (éditeur SQL Supabase ou connecteur) : tout est annulé à la fin.
-- Chaque ligne du résultat doit avoir ok = true.
begin;
create temp table r (n serial, test text, ok boolean, detail text);
grant all on r to anon, authenticated;
grant usage on sequence r_n_seq to anon, authenticated;

-- Jeu d'essai
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000ad01', 'admin@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000c001', 'client@test.local', 'authenticated', 'authenticated');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000ad01';
insert into public.artists (id, name, slug) values ('00000000-0000-0000-0000-0000000000a1', 'TEST ARTISTE', 'test-artiste-sql');
insert into public.artworks (id, slug, title, artist_id, catalogue_id, price_cents, kind, stock)
  select x.id, x.slug, x.title, '00000000-0000-0000-0000-0000000000a1', c.id, x.price, x.kind::public.artwork_kind, x.stock
  from public.categories c, (values
    ('00000000-0000-0000-0000-0000000000b1'::uuid, 'test-sql-u1', 'Unique 1', 45000, 'unique', 1),
    ('00000000-0000-0000-0000-0000000000b2'::uuid, 'test-sql-u2', 'Unique 2', 120000, 'unique', 1),
    ('00000000-0000-0000-0000-0000000000b3'::uuid, 'test-sql-e1', 'Edition 1', 8000, 'edition', 2),
    ('00000000-0000-0000-0000-0000000000b4'::uuid, 'test-sql-u4', 'Unique 4', 30000, 'unique', 1)
  ) as x(id, slug, title, price, kind, stock)
  where c.slug = 'tableaux-contemporains';

-- Les numéros attendus supposent une base sans commande ni facture de l'année en cours.
do $t$
declare
  o1 public.orders; o2 public.orders; o3 public.orders; o4 public.orders;
  v jsonb; v_txt text;
  v_year text := to_char(now() at time zone 'Europe/Paris', 'YY');
  addr jsonb := '{"line1":"1 rue Test","postal_code":"75001","city":"Paris","country":"FR"}';
  meta jsonb := '{"accepted_terms":true,"terms_version":"t"}';
begin
  o1 := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b1","quantity":5}]',
        '{"email":"Test@Example.com","first_name":"Léa"}', addr, null, meta);
  insert into r(test, ok, detail) values
    ('commande : total = 450 + 60 € (quantité forcée à 1)', o1.total_cents = 51000, o1.total_cents::text),
    ('commande : numéro AE-AA-00001', o1.number = 'AE-' || v_year || '-00001', o1.number),
    ('commande : référence AEAA00001', o1.payment_reference = 'AE' || v_year || '00001', o1.payment_reference),
    ('commande : réservée jusqu''à 23:59:59 (Paris)', to_char(o1.reserved_until at time zone 'Europe/Paris', 'HH24:MI:SS') = '23:59:59', (o1.reserved_until at time zone 'Europe/Paris')::text),
    ('œuvre passée en reserved', (select status::text from public.artworks where id = '00000000-0000-0000-0000-0000000000b1') = 'reserved', null),
    ('2 e-mails en file (client + admin)', (select count(*) from public.email_outbox where order_id = o1.id) = 2, null);

  begin
    o2 := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b1"}]', '{"email":"b@example.com"}', addr, null, meta);
    insert into r(test, ok) values ('double vente refusée', false);
  exception when others then
    insert into r(test, ok, detail) values ('double vente refusée', sqlerrm = 'artwork_unavailable', sqlerrm);
  end;

  begin
    o2 := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b2"}]', '{"email":"b@example.com"}', addr, null, '{"terms_version":"t"}');
    insert into r(test, ok) values ('CGV obligatoires', false);
  exception when others then
    insert into r(test, ok, detail) values ('CGV obligatoires', sqlerrm = 'terms_not_accepted', sqlerrm);
  end;

  o3 := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b3","quantity":2}]', '{"email":"c@example.com"}', addr, null, meta);
  insert into r(test, ok, detail) values
    ('édition x2 : total 160 + 60 €', o3.total_cents = 22000, o3.total_cents::text),
    ('édition stock 0 → reserved', (select stock = 0 and status = 'reserved' from public.artworks where id = '00000000-0000-0000-0000-0000000000b3'), null);

  o1 := public.confirm_payment(o1.id, 51000, current_date, 'instantane', null);
  insert into r(test, ok, detail) values
    ('paiement complet → paid', o1.status = 'paid', o1.status::text),
    ('facture numérotée', o1.invoice_number like 'FA-%', o1.invoice_number),
    ('œuvre vendue', (select status::text from public.artworks where id = '00000000-0000-0000-0000-0000000000b1') = 'sold', null);
  v_txt := o1.invoice_number;

  o2 := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b2"}]', '{"email":"d@example.com"}', addr, null, meta);
  o4 := o2;
  o2 := public.confirm_payment(o2.id, 100000, current_date, 'classique', null);
  insert into r(test, ok, detail) values
    ('paiement partiel → payment_partial', o2.status = 'payment_partial', o2.status::text),
    ('réservation prolongée de 3 jours', o2.reserved_until = o4.reserved_until + interval '3 days', o2.reserved_until::text);
  o2 := public.confirm_payment(o2.id, 26000, current_date, 'classique', null);
  insert into r(test, ok, detail) values
    ('solde → paid, facture N+1 (sans trou)', o2.status = 'paid'
      and substr(o2.invoice_number, 4)::int = substr(v_txt, 4)::int + 1, v_txt || ' → ' || o2.invoice_number);

  o4 := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b4"}]', '{"email":"e@example.com"}', addr, null, meta);
  v := public.process_reservations(now() + interval '49 hours');
  insert into r(test, ok, detail) values ('J+2 : relance 48 h (2 commandes)', (v ->> 'reminded_48h')::int = 2, v::text);
  v := public.process_reservations(now() + interval '50 hours');
  insert into r(test, ok, detail) values ('relance 48 h envoyée une seule fois', (v ->> 'reminded_48h')::int = 0, v::text);
  v := public.process_reservations(o4.reserved_until - interval '2 hours');
  insert into r(test, ok, detail) values ('veille de l''échéance (2 commandes)', (v ->> 'last_day')::int = 2, v::text);
  v := public.process_reservations(o4.reserved_until + interval '1 minute');
  insert into r(test, ok, detail) values
    ('échéance dépassée → 2 annulations', (v ->> 'expired')::int = 2, v::text),
    ('pièce unique remise en vente', (select status::text from public.artworks where id = '00000000-0000-0000-0000-0000000000b4') = 'available', null),
    ('édition remise en stock', (select stock = 2 and status = 'available' from public.artworks where id = '00000000-0000-0000-0000-0000000000b3'), null),
    ('e-mail d''expiration une seule fois', (select count(*) from public.email_outbox where order_id = o4.id and template = 'reservation_expired') = 1, null);

  v := public.request_withdrawal(lower(o1.number), 'test@example.com', 'Léa', 'Martin', 'FR76 3000 6000 0112 3456 7890 189', '203.0.113.5');
  insert into r(test, ok, detail) values
    ('rétractation → withdrawal_requested', v ->> 'status' = 'withdrawal_requested', v ->> 'created_at'),
    ('accusé de réception en file', (select count(*) from public.email_outbox where template = 'withdrawal_ack' and order_id = o1.id) = 1, null);
  begin
    v := public.request_withdrawal(o1.number, 'autre@example.com', 'X', 'Y');
    insert into r(test, ok) values ('rétractation : e-mail différent de la commande refusé', false);
  exception when others then
    insert into r(test, ok, detail) values ('rétractation : e-mail différent de la commande refusé', sqlerrm = 'order_not_found', sqlerrm);
  end;

  insert into r(test, ok) values
    ('IBAN valide (mod 97)', private.iban_is_valid('FR76 3000 6000 0112 3456 7890 189')),
    ('IBAN faux refusé', not private.iban_is_valid('FR76 3000 6000 0112 3456 7890 188'));
  begin
    v := public.update_bank_details('00000000-0000-0000-0000-00000000ad01', 'ART ECLAT SAS', 'FR7630006000011234567890189', 'FR7630006000011234567890188', 'AGRIFRPPXXX', 'Banque');
    insert into r(test, ok) values ('IBAN : re-saisie différente refusée', false);
  exception when others then
    insert into r(test, ok, detail) values ('IBAN : re-saisie différente refusée', sqlerrm = 'iban_confirmation_mismatch', sqlerrm);
  end;
  begin
    v := public.update_bank_details('00000000-0000-0000-0000-00000000c001', 'X', 'FR7630006000011234567890189', 'FR7630006000011234567890189', 'AGRIFRPPXXX', 'B');
    insert into r(test, ok) values ('IBAN : acteur non admin refusé', false);
  exception when others then
    insert into r(test, ok, detail) values ('IBAN : acteur non admin refusé', sqlerrm = 'actor_not_admin', sqlerrm);
  end;
  o3 := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b4"}]', '{"email":"f@example.com"}', addr, null, meta);
  v := public.update_bank_details('00000000-0000-0000-0000-00000000ad01', 'ART  ECLAT SAS', 'fr76 3000 6000 0112 3456 7890 189', 'FR7630006000011234567890189', 'agrifrppxxx', 'Banque Test', '203.0.113.9');
  insert into r(test, ok, detail) values
    ('IBAN modifié, is_demo = false', (public.public_settings() -> 'bank' ->> 'is_demo')::boolean = false
      and public.public_settings() -> 'bank' ->> 'account_holder' = 'ART ECLAT SAS', public.public_settings() -> 'bank' ->> 'account_holder'),
    ('commandes en attente prévenues (D5)', (v ->> 'pending_orders_notified')::int >= 1, v ->> 'pending_orders_notified'),
    ('alerte admin A3 en file', (select count(*) from public.email_outbox where template = 'admin_bank_changed' and to_email is null) >= 1, null),
    ('journal d''audit écrit', (select count(*) from public.audit_log where action = 'bank.update') >= 1, null);
  begin
    v := public.update_settings('{"bank":{"iban":"x"}}');
    insert into r(test, ok) values ('update_settings ne touche pas à l''IBAN', false);
  exception when others then
    insert into r(test, ok, detail) values ('update_settings ne touche pas à l''IBAN', sqlerrm = 'bank_requires_dedicated_flow', sqlerrm);
  end;
end;
$t$;

-- Formats de tirage (D14) : prix par format, stock partagé, format obligatoire.
insert into public.artworks (id, slug, title, artist_id, catalogue_id, price_cents, kind, stock, edition_size)
  select '00000000-0000-0000-0000-0000000000b5', 'test-sql-photo', 'Photo formats', '00000000-0000-0000-0000-0000000000a1', c.id, 6000, 'edition', 3, 30
  from public.categories c where c.slug = 'photo';
insert into public.artwork_variants (id, artwork_id, label, width_cm, height_cm, price_cents, position, enabled) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b5', '24 × 36 cm', 24, 36, 6000, 0, true),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000b5', '60 × 90 cm, tirage sur aluminium', 60, 90, 36000, 1, true),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000b5', '80 × 120 cm', 80, 120, 90000, 2, false);
do $t$
declare
  o public.orders;
  addr jsonb := '{"line1":"1 rue Test","postal_code":"75001","city":"Paris","country":"FR"}';
  meta jsonb := '{"accepted_terms":true,"terms_version":"t"}';
begin
  begin
    o := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b5"}]', '{"email":"g@example.com"}', addr, null, meta);
    insert into r(test, ok) values ('format : obligatoire si l''œuvre en a', false);
  exception when others then
    insert into r(test, ok, detail) values ('format : obligatoire si l''œuvre en a', sqlerrm = 'variant_required', sqlerrm);
  end;
  begin
    o := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b3","variant_id":"00000000-0000-0000-0000-0000000000f1"}]', '{"email":"g@example.com"}', addr, null, meta);
    insert into r(test, ok) values ('format : d''une autre œuvre refusé', false);
  exception when others then
    insert into r(test, ok, detail) values ('format : d''une autre œuvre refusé', sqlerrm = 'variant_not_found', sqlerrm);
  end;
  begin
    o := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b5","variant_id":"00000000-0000-0000-0000-0000000000f3"}]', '{"email":"g@example.com"}', addr, null, meta);
    insert into r(test, ok) values ('format : désactivé refusé', false);
  exception when others then
    insert into r(test, ok, detail) values ('format : désactivé refusé', sqlerrm = 'artwork_unavailable', sqlerrm);
  end;

  o := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b5","variant_id":"00000000-0000-0000-0000-0000000000f1"},
                             {"artwork_id":"00000000-0000-0000-0000-0000000000b5","variant_id":"00000000-0000-0000-0000-0000000000f2"}]',
        '{"email":"g@example.com"}', addr, null, meta);
  insert into r(test, ok, detail) values
    ('format : prix de chaque format (60 + 360 + 60 €)', o.total_cents = 48000, o.total_cents::text),
    ('format : stock partagé 3 → 1', (select stock from public.artworks where id = '00000000-0000-0000-0000-0000000000b5') = 1, null),
    ('format : libellé figé dans la ligne', exists (select 1 from public.order_items where order_id = o.id
      and variant_id = '00000000-0000-0000-0000-0000000000f2' and snapshot ->> 'variant_label' = '60 × 90 cm, tirage sur aluminium'
      and unit_price_cents = 36000 and (snapshot ->> 'width_cm')::numeric = 60), null);
  begin
    o := public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000000b5","variant_id":"00000000-0000-0000-0000-0000000000f1"},
                               {"artwork_id":"00000000-0000-0000-0000-0000000000b5","variant_id":"00000000-0000-0000-0000-0000000000f2"}]',
          '{"email":"h@example.com"}', addr, null, meta);
    insert into r(test, ok) values ('format : stock partagé dépassé refusé', false);
  exception when others then
    insert into r(test, ok, detail) values ('format : stock partagé dépassé refusé', sqlerrm = 'artwork_unavailable', sqlerrm);
  end;
end;
$t$;

-- Visiteur anonyme
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
insert into r(test, ok, detail) select 'anonyme : ne lit pas orders', count(*) = 0, count(*)::text from public.orders;
insert into r(test, ok, detail) select 'anonyme : ne lit pas settings', count(*) = 0, count(*)::text from public.settings;
insert into r(test, ok, detail) select 'anonyme : ne lit pas email_outbox', count(*) = 0, count(*)::text from public.email_outbox;
insert into r(test, ok, detail) select 'anonyme : ne lit pas page_views', count(*) = 0, count(*)::text from public.page_views;
insert into r(test, ok) select 'anonyme : public_settings sans « private »', not (public.public_settings() ? 'private');
insert into r(test, ok) select 'anonyme : public_settings contient l''IBAN', public.public_settings() -> 'bank' ? 'iban';
insert into r(test, ok, detail) select 'anonyme : lit les formats de tirage', count(*) > 0, count(*)::text from public.artwork_variants;
insert into r(test, ok, detail) select 'anonyme : la recherche « obe » trouve OBEY', jsonb_array_length(x->'artworks') > 0 and x->'artists' @> '[{"slug":"obey-shepard-fairey"}]', jsonb_array_length(x->'artworks')::text from (select public.search_catalog('obe') x) s;
insert into r(test, ok, detail) select 'anonyme : recherche sans danger avec des caractères spéciaux', x = '{"artworks":[],"artists":[]}'::jsonb, x::text from (select public.search_catalog('&|!:*() '';--') x) s;
insert into r(test, ok, detail) select 'anonyme : la recherche ne renvoie que des œuvres publiques', bool_and(e->>'status' in ('available', 'reserved', 'sold')), count(*)::text from jsonb_array_elements(public.search_catalog('ca', 60)->'artworks') e;
insert into r(test, ok, detail) select 'anonyme : la recherche plafonne à 60 résultats', jsonb_array_length(public.search_catalog('art', 500)->'artworks') <= 60, jsonb_array_length(public.search_catalog('art', 500)->'artworks')::text;

-- Client connecté (non admin)
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-00000000c001"}';
do $t$
declare v public.orders;
begin
  begin
    v := public.confirm_payment('00000000-0000-0000-0000-000000000000', 100, current_date);
    insert into r(test, ok) values ('client : confirm_payment refusé', false);
  exception when others then insert into r(test, ok, detail) values ('client : confirm_payment refusé', sqlerrm = 'forbidden', sqlerrm); end;
  begin
    perform public.create_order('[]', '{}', '{}', null, '{}');
    insert into r(test, ok) values ('client : create_order direct refusé', false);
  exception when others then insert into r(test, ok, detail) values ('client : create_order direct refusé', sqlstate = '42501', sqlerrm); end;
  begin
    perform public.update_bank_details('00000000-0000-0000-0000-00000000ad01', 'X', 'a', 'a', 'b', 'c');
    insert into r(test, ok) values ('client : update_bank_details refusé', false);
  exception when others then insert into r(test, ok, detail) values ('client : update_bank_details refusé', sqlstate = '42501', sqlerrm); end;
  begin
    update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000c001';
    insert into r(test, ok) values ('client : ne peut pas se promouvoir admin', false);
  exception when others then insert into r(test, ok, detail) values ('client : ne peut pas se promouvoir admin', sqlstate = '42501', sqlerrm); end;
  begin
    update public.artwork_variants set price_cents = 1 where artwork_id = '00000000-0000-0000-0000-0000000000b5';
    insert into r(test, ok, detail) select 'client : ne modifie pas les formats', price_cents = 6000, price_cents::text
      from public.artwork_variants where id = '00000000-0000-0000-0000-0000000000f1';
  exception when others then insert into r(test, ok, detail) values ('client : ne modifie pas les formats', true, sqlerrm); end;
  insert into r(test, ok, detail) select 'client : ne lit pas les commandes des autres', count(*) = 0, count(*)::text from public.orders;
end;
$t$;

-- Admin connecté
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-00000000ad01"}';
do $t$
begin
  insert into r(test, ok, detail) select 'admin : lit toutes les commandes', count(*) >= 4, count(*)::text from public.orders;
  begin
    perform public.update_bank_details('00000000-0000-0000-0000-00000000ad01', 'X', 'FR7630006000011234567890189', 'FR7630006000011234567890189', 'AGRIFRPPXXX', 'c');
    insert into r(test, ok) values ('admin : IBAN direct par l''API refusé (session volée)', false);
  exception when others then insert into r(test, ok, detail) values ('admin : IBAN direct par l''API refusé (session volée)', sqlstate = '42501', sqlerrm); end;
end;
$t$;

reset role;
select n, ok, test, detail from r order by n;
rollback;
