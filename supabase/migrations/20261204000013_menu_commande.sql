-- Art Éclat — 13 : liens du pied de page (spec 14.3, 12.7)
-- « Renoncer au contrat ici » mène à la fonction de rétractation (/renoncer-au-contrat) ;
-- « Suivre ma commande » (suivi sans compte) rejoint la colonne ART ÉCLAT.

update public.menus
set content = jsonb_set(
  content, '{links}',
  (select jsonb_agg(case when l ->> 'href' = '/retractation'
                         then jsonb_set(l, '{href}', '"/renoncer-au-contrat"') else l end
                    order by ord)
   from jsonb_array_elements(content -> 'links') with ordinality as t(l, ord)))
where location = 'footer' and content -> 'links' @> '[{"href": "/retractation"}]';

update public.menus
set content = jsonb_set(content, '{links}',
  (content -> 'links') || '[{"href": "/commande/suivi", "label": "Suivre ma commande"}]'::jsonb)
where location = 'footer' and content ->> 'label' = 'ART ÉCLAT'
  and not (content -> 'links' @> '[{"href": "/commande/suivi"}]');
