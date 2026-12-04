-- Art Éclat — limitation de débit des formulaires sensibles (spec 12.4 : commande, par IP).
-- Fenêtre fixe : `p_max` appels par clé et par fenêtre de `p_window_seconds`.
-- Appelée par le serveur uniquement (clé secrète) ; les clés contiennent une empreinte de l'IP,
-- jamais l'IP en clair.

create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);

create function public.rate_limit_hit(p_key text, p_max int, p_window_seconds int)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  if not private.is_trusted() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into private.rate_limits (key, window_start, hits) values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = private.rate_limits.hits + 1
  returning hits into v_hits;
  -- Ménage occasionnel des fenêtres passées.
  if random() < 0.02 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_hits <= p_max;
end;
$$;

revoke all on function public.rate_limit_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, int, int) to service_role;
