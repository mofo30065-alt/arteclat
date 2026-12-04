-- Recherche instantanée (spec 7.5) : plein texte français insensible aux accents sur titre,
-- artiste, technique, support, style, sujet, type et tags (colonne artworks.search),
-- complétée par une recherche approchante sur le titre (pg_trgm) et une recherche d'artistes.
-- Chaque mot tapé est cherché comme préfixe (« obe » trouve « OBEY ») : résultats dès 2 caractères.

create or replace function public.search_catalog(q text, max_artworks int default 6)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_clean text := lower(extensions.unaccent(coalesce(q, '')));
  v_terms text[];
  v_tsquery tsquery;
  v_limit int := least(greatest(coalesce(max_artworks, 6), 1), 60);
  v_artworks jsonb;
  v_artists jsonb;
begin
  -- Mots de 2 caractères ou plus, lettres et chiffres uniquement : rien ne peut casser la requête.
  select array_agg(t) into v_terms
  from unnest(regexp_split_to_array(v_clean, '[^a-z0-9]+')) t
  where length(t) >= 2;

  if v_terms is null then
    return jsonb_build_object('artworks', '[]'::jsonb, 'artists', '[]'::jsonb);
  end if;

  v_tsquery := to_tsquery('french', array_to_string(
    array(select t || ':*' from unnest(v_terms) t), ' & '));

  select coalesce(jsonb_agg(r order by r.rank desc, r.sold, r.published_at desc nulls last), '[]'::jsonb)
  into v_artworks
  from (
    select
      v.slug, v.title, v.artist_name, v.artist_slug, v.type_label, v.width_cm, v.height_cm,
      v.price_cents, v.status, v.image_path, v.image_width, v.image_height, v.image_alt,
      v.published_at,
      (v.status = 'sold') as sold,
      ts_rank(a.search, v_tsquery)
        + extensions.similarity(lower(extensions.unaccent(v.title)), v_clean) as rank
    from public.v_artworks_public v
    join public.artworks a on a.id = v.id
    where a.search @@ v_tsquery
       or lower(extensions.unaccent(v.title)) operator(extensions.%) v_clean
    order by (v.status = 'sold'), rank desc
    limit v_limit
  ) r;

  select coalesce(jsonb_agg(jsonb_build_object('slug', ar.slug, 'name', ar.name) order by ar.name), '[]'::jsonb)
  into v_artists
  from (
    select ar.slug, ar.name
    from public.artists ar
    where exists (
        select 1 from public.artworks a
        where a.artist_id = ar.id and a.status in ('available', 'reserved', 'sold')
      )
      and (
        select bool_and(lower(extensions.unaccent(ar.name)) like '%' || t || '%')
        from unnest(v_terms) t
      )
    order by ar.name
    limit 4
  ) ar;

  return jsonb_build_object('artworks', v_artworks, 'artists', v_artists);
end;
$$;

revoke all on function public.search_catalog(text, int) from public;
grant execute on function public.search_catalog(text, int) to anon, authenticated, service_role;
