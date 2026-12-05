-- Art Éclat — mesure d'audience : durée de conservation (D1, D70).
-- Les pages vues brutes sont effacées après 13 mois (recommandation CNIL pour la mesure
-- d'audience exemptée de consentement). Tâche quotidienne dans Supabase (pg_cron).

create function private.purge_page_views() returns integer
language sql security definer set search_path = ''
as $$
  with d as (
    delete from public.page_views
    where day < ((now() at time zone 'Europe/Paris')::date - interval '13 months')
    returning 1
  )
  select count(*)::int from d;
$$;

revoke all on function private.purge_page_views() from public, anon, authenticated;

select cron.schedule('art-eclat-purge-visites', '30 3 * * *', 'select private.purge_page_views();');
