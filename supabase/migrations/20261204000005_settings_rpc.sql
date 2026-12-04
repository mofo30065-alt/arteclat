-- Art Éclat — 5/6 : paramètres et coordonnées bancaires (spec 13.5, 16.7 ; DECISIONS D4, D5)

-- Paramètres publics : tout sauf la clé « private ». L'IBAN y figure (affiché aux acheteurs).
create function public.public_settings() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select data - 'private' from public.settings where id = 1;
$$;

-- ---------------------------------------------------------------------------
-- Validation IBAN / BIC
-- ---------------------------------------------------------------------------
create function private.normalize_iban(p_iban text) returns text
language sql immutable set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_iban, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- Clé de contrôle ISO 13616 (mod 97 = 1).
create function private.iban_is_valid(p_iban text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  v text := private.normalize_iban(p_iban);
  v_rearranged text;
  v_digits text := '';
  v_rem int := 0;
  c text;
  i int;
begin
  if v !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' then
    return false;
  end if;
  if left(v, 2) = 'FR' and length(v) <> 27 then
    return false;
  end if;
  v_rearranged := substr(v, 5) || left(v, 4);
  for i in 1 .. length(v_rearranged) loop
    c := substr(v_rearranged, i, 1);
    if c ~ '[A-Z]' then
      v_digits := v_digits || (ascii(c) - 55)::text;
    else
      v_digits := v_digits || c;
    end if;
  end loop;
  for i in 1 .. length(v_digits) loop
    v_rem := (v_rem * 10 + substr(v_digits, i, 1)::int) % 97;
  end loop;
  return v_rem = 1;
end;
$$;

create function private.mask_iban(p_iban text) returns text
language sql immutable set search_path = ''
as $$
  select case when p_iban is null or length(p_iban) < 8 then '••••'
              else left(p_iban, 4) || ' •••• •••• ' || right(p_iban, 4) end;
$$;

-- ---------------------------------------------------------------------------
-- update_settings : tout sauf les coordonnées bancaires (admin)
-- ---------------------------------------------------------------------------
create function public.update_settings(p_patch jsonb, p_ip inet default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_before jsonb;
  v_after jsonb;
  k text;
begin
  if not (private.is_admin() or private.is_trusted()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if jsonb_typeof(p_patch) is distinct from 'object' then
    raise exception 'invalid_patch' using errcode = '22023';
  end if;
  if p_patch ? 'bank' then
    raise exception 'bank_requires_dedicated_flow' using errcode = '42501';
  end if;

  select data into v_before from public.settings where id = 1 for update;
  v_after := v_before;
  for k in select jsonb_object_keys(p_patch) loop
    if jsonb_typeof(p_patch -> k) = 'object' and jsonb_typeof(v_after -> k) = 'object' then
      v_after := jsonb_set(v_after, array[k], (v_after -> k) || (p_patch -> k));
    else
      v_after := jsonb_set(v_after, array[k], p_patch -> k, true);
    end if;
  end loop;

  update public.settings set data = v_after where id = 1;
  insert into public.audit_log (actor, action, entity, entity_id, before, after, ip)
  values ((select auth.uid()), 'settings.update', 'settings', '1',
          jsonb_build_object('changes', (select jsonb_object_agg(key, v_before -> key) from jsonb_object_keys(p_patch) key)),
          jsonb_build_object('changes', p_patch), p_ip);
  return v_after - 'private';
end;
$$;

-- ---------------------------------------------------------------------------
-- update_bank_details — SERVEUR UNIQUEMENT (clé secrète).
-- Le serveur vérifie la session admin ET re-vérifie le mot de passe, puis appelle cette fonction
-- en indiquant l'admin (p_actor). Un admin connecté ne peut pas l'appeler directement par l'API :
-- une session volée ne suffit donc pas à changer l'IBAN.
-- ---------------------------------------------------------------------------
create function public.update_bank_details(
  p_actor uuid, p_account_holder text, p_iban text, p_iban_confirmation text, p_bic text,
  p_bank_name text, p_ip inet default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_iban text := private.normalize_iban(p_iban);
  v_bic text := upper(regexp_replace(coalesce(p_bic, ''), '\s', '', 'g'));
  v_holder text := trim(regexp_replace(coalesce(p_account_holder, ''), '\s+', ' ', 'g'));
  v_before jsonb;
  v_after jsonb;
  v_actor_email text;
  v_notified int := 0;
  v_stamp text := to_char(now(), 'YYYYMMDDHH24MISSUS');
  r record;
begin
  if not private.is_trusted() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'actor_not_admin' using errcode = '42501';
  end if;
  if v_holder = '' then
    raise exception 'missing_account_holder' using errcode = '22023';
  end if;
  if v_iban <> private.normalize_iban(p_iban_confirmation) then
    raise exception 'iban_confirmation_mismatch' using errcode = '22023';
  end if;
  if not private.iban_is_valid(v_iban) then
    raise exception 'invalid_iban' using errcode = '22023';
  end if;
  if v_bic !~ '^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$' then
    raise exception 'invalid_bic' using errcode = '22023';
  end if;

  select data -> 'bank' into v_before from public.settings where id = 1 for update;
  v_after := jsonb_build_object(
    'account_holder', v_holder, 'iban', v_iban, 'bic', v_bic,
    'bank_name', nullif(trim(coalesce(p_bank_name, '')), ''),
    'is_demo', false, 'updated_at', now());

  update public.settings set data = jsonb_set(data, '{bank}', v_after) where id = 1;

  insert into public.audit_log (actor, action, entity, entity_id, before, after, ip)
  values (p_actor, 'bank.update', 'settings', 'bank', v_before, v_after, p_ip);

  select email into v_actor_email from auth.users where id = p_actor;

  -- Alerte A3 à l'adresse administrateur (valeurs masquées).
  perform private.enqueue_email('admin_bank_changed', null, null, jsonb_build_object(
    'before', jsonb_build_object('account_holder', v_before ->> 'account_holder',
      'iban', private.mask_iban(v_before ->> 'iban'), 'bic', v_before ->> 'bic'),
    'after', jsonb_build_object('account_holder', v_holder,
      'iban', private.mask_iban(v_iban), 'bic', v_bic),
    'actor_email', v_actor_email, 'ip', host(p_ip), 'changed_at', now()),
    'admin_bank_changed:' || v_stamp);

  -- D5 : les commandes en attente passent sur les nouvelles coordonnées, clients prévenus.
  for r in select id, email from public.orders
           where status in ('pending_payment', 'payment_partial') loop
    perform private.enqueue_email('bank_details_updated', r.email, r.id, '{}',
      'bank_details_updated:' || r.id || ':' || v_stamp);
    perform private.add_order_event(r.id, 'bank_details_updated',
      'Coordonnées bancaires mises à jour : nouvel e-mail envoyé au client');
    v_notified := v_notified + 1;
  end loop;

  return jsonb_build_object('bank', v_after, 'pending_orders_notified', v_notified);
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated, service_role;

grant execute on function public.public_settings() to anon, authenticated, service_role;
revoke all on function public.update_settings(jsonb, inet) from public, anon;
revoke all on function public.update_bank_details(uuid, text, text, text, text, text, inet) from public, anon, authenticated;
grant execute on function public.update_settings(jsonb, inet) to authenticated, service_role;
grant execute on function public.update_bank_details(uuid, text, text, text, text, text, inet) to service_role;
