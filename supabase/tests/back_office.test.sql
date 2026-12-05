-- Art Éclat — tests SQL du back-office (phase 9). Tout est annulé à la fin (rollback) : aucune
-- donnée conservée, aucun e-mail envoyé. Chaque ligne du résultat doit avoir ok = true.
-- Critères : un non-admin ne peut appeler aucune fonction d'administration ni écrire dans le
-- catalogue ; le changement d'IBAN écrit le journal et met l'alerte A3 en file.
begin;
create temp table r (n serial, test text, ok boolean, detail text);
grant all on r to anon, authenticated;
grant usage on sequence r_n_seq to anon, authenticated;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000ad09', 'admin9@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000c009', 'client9@test.local', 'authenticated', 'authenticated');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000ad09';
insert into public.artists (id, name, slug) values ('00000000-0000-0000-0000-0000000009a1', 'TEST ARTISTE BO', 'test-artiste-bo');
insert into public.artworks (id, slug, title, artist_id, catalogue_id, price_cents, kind, stock, status)
  select x.id, x.slug, x.title, '00000000-0000-0000-0000-0000000009a1', c.id, x.price, x.kind::public.artwork_kind, x.stock, 'available'
  from public.categories c, (values
    ('00000000-0000-0000-0000-0000000009b1'::uuid, 'test-bo-u1', 'Unique BO', 45000, 'unique', 1),
    ('00000000-0000-0000-0000-0000000009b2'::uuid, 'test-bo-e1', 'Edition BO', 8000, 'edition', 3)
  ) as x(id, slug, title, price, kind, stock)
  where c.slug = 'tableaux-contemporains';
insert into public.pages (slug, title, body_html, kind) values ('test-bo-page', 'Page BO', '<p>v1</p>', 'content');

-- Commande en attente (pour le relevé), créée par le serveur.
create temp table t_order as
  select (public.create_order('[{"artwork_id":"00000000-0000-0000-0000-0000000009b1"}]',
          '{"email":"bo@example.com","first_name":"Léa"}',
          '{"line1":"1 rue Test","postal_code":"75001","city":"Paris","country":"FR"}', null,
          '{"accepted_terms":true,"terms_version":"t"}')).id as id;
grant select on t_order to anon, authenticated;

-- Appels d'administration et écritures du catalogue : refusés pour un anonyme et un client.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $t$
declare
  who text := 'anonyme';
  calls text[] := array[
    'select public.admin_visit_stats(p_days => 30)',
    'select public.admin_customers(p_search => null, p_limit => 10)',
    'select public.admin_mark_artwork_sold(p_artwork_id => ''00000000-0000-0000-0000-0000000009b2'')',
    'select public.admin_release_artwork(p_artwork_id => ''00000000-0000-0000-0000-0000000009b1'')',
    'select public.confirm_statement_payment(p_order_id => (select id from t_order), p_amount_cents => 45000, p_received_on => current_date, p_line_key => repeat(''x'', 64), p_label => ''VIR'')',
    'select public.confirm_payment(p_order_id => (select id from t_order), p_amount_cents => 1, p_received_on => current_date)',
    'select public.extend_reservation(p_order_id => (select id from t_order), p_days => 3)',
    'select public.send_payment_reminder(p_order_id => (select id from t_order))',
    'select public.mark_order_preparing(p_order_id => (select id from t_order))',
    'select public.ship_order(p_order_id => (select id from t_order), p_carrier => ''La Poste'', p_tracking_number => ''123'')',
    'select public.mark_order_delivered(p_order_id => (select id from t_order))',
    'select public.refund_order(p_order_id => (select id from t_order), p_amount_cents => 1)',
    'select public.add_order_note(p_order_id => (select id from t_order), p_body => ''note'')',
    'select public.update_settings(p_patch => ''{"shop":{"shipping_cents":0}}'')',
    'select public.update_bank_details(p_actor => ''00000000-0000-0000-0000-00000000ad09'', p_account_holder => ''X'', p_iban => ''FR7630006000011234567890189'', p_iban_confirmation => ''FR7630006000011234567890189'', p_bic => ''AGRIFRPPXXX'', p_bank_name => ''B'')'
  ];
  c text;
  n int;
begin
  foreach c in array calls loop
    begin
      execute c;
      insert into r(test, ok, detail) values (who || ' : refusé — ' || substring(c from 'public\.(\w+)'), false, 'accepté');
    exception when others then
      insert into r(test, ok, detail) values (who || ' : refusé — ' || substring(c from 'public\.(\w+)'), sqlstate = '42501', sqlstate || ' ' || sqlerrm);
    end;
  end loop;

  begin
    insert into public.artworks (slug, title, artist_id, catalogue_id, price_cents, kind, stock)
      select 'test-bo-intrus', 'Intrus', '00000000-0000-0000-0000-0000000009a1', id, 1, 'unique', 1
      from public.categories where slug = 'tableaux-contemporains';
    insert into r(test, ok) values (who || ' : ne crée pas d''œuvre', false);
  exception when others then insert into r(test, ok, detail) values (who || ' : ne crée pas d''œuvre', true, sqlerrm); end;
  begin update public.artworks set price_cents = 1 where id = '00000000-0000-0000-0000-0000000009b2'; exception when others then null; end;
  begin update public.pages set title = 'piraté' where slug = 'test-bo-page'; exception when others then null; end;
  begin update public.home_sections set enabled = not enabled; exception when others then null; end;
  begin
    select count(*) into n from public.audit_log;
    insert into r(test, ok, detail) values (who || ' : ne lit pas le journal', n = 0, n::text);
  exception when others then insert into r(test, ok, detail) values (who || ' : ne lit pas le journal', true, sqlerrm); end;
  begin
    select count(*) into n from public.page_versions;
    insert into r(test, ok, detail) values (who || ' : ne lit pas les versions de pages', n = 0, n::text);
  exception when others then insert into r(test, ok, detail) values (who || ' : ne lit pas les versions de pages', true, sqlerrm); end;
end;
$t$;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-00000000c009"}';
do $t$
declare
  who text := 'client';
  calls text[] := array[
    'select public.admin_visit_stats(p_days => 30)',
    'select public.admin_customers(p_search => null, p_limit => 10)',
    'select public.admin_mark_artwork_sold(p_artwork_id => ''00000000-0000-0000-0000-0000000009b2'')',
    'select public.admin_release_artwork(p_artwork_id => ''00000000-0000-0000-0000-0000000009b1'')',
    'select public.confirm_statement_payment(p_order_id => (select id from t_order), p_amount_cents => 45000, p_received_on => current_date, p_line_key => repeat(''x'', 64), p_label => ''VIR'')',
    'select public.confirm_payment(p_order_id => (select id from t_order), p_amount_cents => 1, p_received_on => current_date)',
    'select public.extend_reservation(p_order_id => (select id from t_order), p_days => 3)',
    'select public.send_payment_reminder(p_order_id => (select id from t_order))',
    'select public.mark_order_preparing(p_order_id => (select id from t_order))',
    'select public.ship_order(p_order_id => (select id from t_order), p_carrier => ''La Poste'', p_tracking_number => ''123'')',
    'select public.mark_order_delivered(p_order_id => (select id from t_order))',
    'select public.refund_order(p_order_id => (select id from t_order), p_amount_cents => 1)',
    'select public.add_order_note(p_order_id => (select id from t_order), p_body => ''note'')',
    'select public.update_settings(p_patch => ''{"shop":{"shipping_cents":0}}'')',
    'select public.update_bank_details(p_actor => ''00000000-0000-0000-0000-00000000ad09'', p_account_holder => ''X'', p_iban => ''FR7630006000011234567890189'', p_iban_confirmation => ''FR7630006000011234567890189'', p_bic => ''AGRIFRPPXXX'', p_bank_name => ''B'')'
  ];
  c text;
  n int;
begin
  foreach c in array calls loop
    begin
      execute c;
      insert into r(test, ok, detail) values (who || ' : refusé — ' || substring(c from 'public\.(\w+)'), false, 'accepté');
    exception when others then
      insert into r(test, ok, detail) values (who || ' : refusé — ' || substring(c from 'public\.(\w+)'), sqlstate = '42501', sqlstate || ' ' || sqlerrm);
    end;
  end loop;

  begin
    insert into public.artworks (slug, title, artist_id, catalogue_id, price_cents, kind, stock)
      select 'test-bo-intrus', 'Intrus', '00000000-0000-0000-0000-0000000009a1', id, 1, 'unique', 1
      from public.categories where slug = 'tableaux-contemporains';
    insert into r(test, ok) values (who || ' : ne crée pas d''œuvre', false);
  exception when others then insert into r(test, ok, detail) values (who || ' : ne crée pas d''œuvre', true, sqlerrm); end;
  begin update public.artworks set price_cents = 1 where id = '00000000-0000-0000-0000-0000000009b2'; exception when others then null; end;
  begin update public.pages set title = 'piraté' where slug = 'test-bo-page'; exception when others then null; end;
  begin update public.home_sections set enabled = not enabled; exception when others then null; end;
  begin
    select count(*) into n from public.audit_log;
    insert into r(test, ok, detail) values (who || ' : ne lit pas le journal', n = 0, n::text);
  exception when others then insert into r(test, ok, detail) values (who || ' : ne lit pas le journal', true, sqlerrm); end;
  begin
    select count(*) into n from public.page_versions;
    insert into r(test, ok, detail) values (who || ' : ne lit pas les versions de pages', n = 0, n::text);
  exception when others then insert into r(test, ok, detail) values (who || ' : ne lit pas les versions de pages', true, sqlerrm); end;
end;
$t$;
reset role;
set local request.jwt.claims = '';
insert into r(test, ok, detail) select 'non-admin : prix de l''œuvre inchangé', price_cents = 8000, price_cents::text
  from public.artworks where id = '00000000-0000-0000-0000-0000000009b2';
insert into r(test, ok, detail) select 'non-admin : page inchangée', title = 'Page BO', title
  from public.pages where slug = 'test-bo-page';

-- Administrateur connecté
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-00000000ad09"}';
do $t$
declare
  v jsonb;
  o public.orders;
  v_ref text;
begin
  update public.artworks set title = 'Unique BO renommée' where id = '00000000-0000-0000-0000-0000000009b1';
  insert into r(test, ok, detail)
    select 'journal : modification d''œuvre tracée (champ modifié seul)',
           a.action = 'artworks.update' and a.actor = '00000000-0000-0000-0000-00000000ad09'
             and a.after ? 'title' and not a.after ? 'price_cents',
           a.action || ' ' || a.after::text
    from public.audit_log a where a.entity = 'artworks' and a.entity_id = '00000000-0000-0000-0000-0000000009b1'
    order by a.id desc limit 1;

  update public.pages set body_html = '<p>v2</p>' where slug = 'test-bo-page';
  insert into r(test, ok, detail)
    select 'pages : version précédente conservée', count(*) = 1 and bool_and(body_html = '<p>v1</p>'), count(*)::text
    from public.page_versions where slug = 'test-bo-page';

  perform public.admin_mark_artwork_sold('00000000-0000-0000-0000-0000000009b2');
  insert into r(test, ok, detail) select 'vendue hors site : stock de l''édition − 1', stock = 2, stock::text
    from public.artworks where id = '00000000-0000-0000-0000-0000000009b2';

  v := public.admin_visit_stats(7);
  insert into r(test, ok, detail) values ('visites : 7 jours renvoyés', jsonb_array_length(v -> 'days') = 7, (v -> 'days')::text);
  insert into r(test, ok, detail) values ('visites : aucune donnée de vente', not (v ? 'revenue' or v ? 'orders'), null);

  insert into r(test, ok, detail) select 'clients : acheteur trouvé', count(*) = 1, count(*)::text
    from public.admin_customers('bo@example.com', 10);

  select payment_reference into v_ref from public.orders where id = (select id from t_order);
  o := public.confirm_statement_payment((select id from t_order), 45000, current_date, repeat('a', 64), 'VIR ' || v_ref);
  insert into r(test, ok, detail) values ('relevé : paiement partiel enregistré', o.amount_received_cents = 45000, o.status::text);
  begin
    perform public.confirm_statement_payment((select id from t_order), 6000, current_date, repeat('a', 64), 'VIR ' || v_ref);
    insert into r(test, ok) values ('relevé : une ligne ne sert qu''une fois', false);
  exception when others then
    insert into r(test, ok, detail) values ('relevé : une ligne ne sert qu''une fois', sqlerrm = 'line_already_used', sqlerrm);
  end;
  o := public.confirm_statement_payment((select id from t_order), 6000, current_date, repeat('b', 64), 'VIR ' || v_ref);
  insert into r(test, ok, detail) values ('relevé : commande payée', o.status = 'paid', o.status::text);
end;
$t$;

-- Serveur (clé secrète) : changement d'IBAN après vérification du mot de passe.
reset role;
set local request.jwt.claims = '{"role":"service_role"}';
do $t$
declare v jsonb;
begin
  v := public.update_bank_details('00000000-0000-0000-0000-00000000ad09', 'ART ECLAT TEST', 'FR7630006000011234567890189',
                                  'FR76 3000 6000 0112 3456 7890 189', 'AGRIFRPPXXX', 'Banque Test', '203.0.113.7');
  insert into r(test, ok, detail)
    select 'IBAN : journal écrit (acteur, IP)', count(*) = 1, count(*)::text
    from public.audit_log where action = 'bank.update' and actor = '00000000-0000-0000-0000-00000000ad09' and ip = '203.0.113.7';
  insert into r(test, ok, detail)
    select 'IBAN : alerte A3 en file, IBAN masqué', count(*) >= 1 and bool_and(data -> 'after' ->> 'iban' like 'FR76 ••••%'), count(*)::text
    from public.email_outbox where template = 'admin_bank_changed' and data ->> 'actor_email' = 'admin9@test.local';
  begin
    perform public.update_bank_details('00000000-0000-0000-0000-00000000ad09', 'X', 'FR7630006000011234567890189',
                                       'FR7630006000011234567890188', 'AGRIFRPPXXX', 'B');
    insert into r(test, ok) values ('IBAN : seconde saisie différente refusée', false);
  exception when others then
    insert into r(test, ok, detail) values ('IBAN : seconde saisie différente refusée', sqlerrm = 'iban_confirmation_mismatch', sqlerrm);
  end;
  begin
    perform public.update_bank_details('00000000-0000-0000-0000-00000000c009', 'X', 'FR7630006000011234567890189',
                                       'FR7630006000011234567890189', 'AGRIFRPPXXX', 'B');
    insert into r(test, ok) values ('IBAN : acteur non admin refusé', false);
  exception when others then
    insert into r(test, ok, detail) values ('IBAN : acteur non admin refusé', sqlerrm = 'actor_not_admin', sqlerrm);
  end;
end;
$t$;

reset role;
select n, ok, test, detail from r order by n;
rollback;
