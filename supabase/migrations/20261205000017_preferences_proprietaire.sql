-- Préférences communiquées par le propriétaire pour les mentions et coordonnées publiques.
update public.settings
set data = jsonb_set(
  jsonb_set(
    jsonb_set(
      data,
      '{company}',
      coalesce(data->'company', '{}'::jsonb) || jsonb_build_object(
        'legal_name', 'Art Éclat',
        'legal_form', '',
        'capital', '',
        'siret', '',
        'rcs', '',
        'vat_number', '',
        'address', '59 Quai Saint Vincent, 96001 Lyon',
        'phone', '',
        'email', case
          when coalesce(data->'company'->>'email', '') like '[À COMPLÉTER%' then ''
          else coalesce(data->'company'->>'email', '')
        end,
        'publication_director', '',
        'host', ''
      ),
      true
    ),
    '{shop}',
    coalesce(data->'shop', '{}'::jsonb) || jsonb_build_object(
      'vat_regime', 'franchise en base de TVA',
      'vat_mention', 'TVA non applicable, art. 293 B du CGI',
      'return_costs_paid_by', 'client'
    ),
    true
  ),
  '{contact,whatsapp_number}',
  to_jsonb('+33748291757'::text),
  true
)
where id = 1;

-- Mise à jour ciblée des contenus seedés : les modifications libres faites dans l'admin restent intactes.
update public.pages
set body_html = replace(
  replace(
    body_html,
    $partnership$<p>[À COMPLÉTER : phrase à garder seulement si la galerie Art Génération l'autorise] En partenariat avec la galerie Art Génération, présente à Paris et à Lyon, nous proposons une collection riche, pour tous les budgets, des éditions d'art aux pièces uniques de grand format.</p>$partnership$,
    ''
  ),
  $identity$<p>{{raison_sociale}}, {{forme_juridique}} au capital de {{capital}}, SIRET {{siret}}, {{adresse}}. {{lien_annuaire}}</p>$identity$,
  $newidentity$<p>Art Éclat est le nom commercial de la galerie en ligne. Adresse : {{adresse}}.</p>$newidentity$
)
where slug = 'qui-sommes-nous';

update public.pages
set body_html = replace(
  replace(
    replace(
      replace(
        replace(
          replace(
            replace(
              body_html,
              $identity$<p>Le site {{site}} est édité par {{raison_sociale}}, {{forme_juridique}} au capital de {{capital}}, immatriculée au {{rcs}}, SIRET {{siret}}, n° de TVA intracommunautaire {{tva_intra}}, dont le siège est situé {{adresse}}.</p>$identity$,
              $newidentity$<p>Le site {{site}} est édité sous le nom commercial {{raison_sociale}}. Adresse : {{adresse}}.</p>$newidentity$
            ),
            $contact$<p>Téléphone : {{telephone}}. E-mail : {{email}}.</p>$contact$,
            $newcontact$<p>E-mail : {{email}}.</p>$newcontact$
          ),
          $directory$<p>{{lien_annuaire}}</p>$directory$,
          ''
        ),
        $director$<h2>Directeur de la publication</h2>
<p>{{directeur_publication}}</p>$director$,
        ''
      ),
      $hosting$<h2>Hébergement</h2>
<p>Site : {{hebergeur}}</p>
<p>Base de données, comptes clients et fichiers : Supabase Inc. ; données stockées dans l'Union européenne (région de Paris).</p>$hosting$,
      ''
    ),
    $credits$<h2>Propriété intellectuelle et crédits</h2>$credits$,
    '<h2>Propriété intellectuelle</h2>'
  ),
  $photo$<p>Crédits photographiques : [À COMPLÉTER : crédits photos et accord du partenaire Art Génération sur l'usage des photos et des textes].</p>$photo$,
  ''
)
where slug = 'mentions-legales';

update public.pages
set body_html = replace(
  body_html,
  $identity$<p>Les présentes conditions générales de vente (CGV) régissent les ventes d'œuvres d'art conclues sur le site {{site}} entre {{raison_sociale}}, {{forme_juridique}} au capital de {{capital}}, {{rcs}}, SIRET {{siret}}, TVA {{tva_intra}}, {{adresse}}, téléphone {{telephone}}, e-mail {{email}} (le « Vendeur ») et toute personne physique agissant en qualité de consommateur (le « Client »). Elles s'appliquent à l'exclusion de toutes autres conditions. La version applicable est celle acceptée lors de la commande.</p>$identity$,
  $newidentity$<p>Les présentes conditions générales de vente (CGV) régissent les ventes d'œuvres d'art conclues sur le site {{site}} entre Art Éclat, nom commercial du vendeur, dont l'adresse est {{adresse}} et l'e-mail de contact {{email}} (le « Vendeur »), et toute personne physique agissant en qualité de consommateur (le « Client »). Elles s'appliquent à l'exclusion de toutes autres conditions. La version applicable est celle acceptée lors de la commande.</p>$newidentity$
)
where slug = 'cgv';

update public.pages
set body_html = replace(
  body_html,
  $recipients$<p>Vos données sont destinées à {{raison_sociale}} et à ses prestataires, qui les traitent pour son compte : hébergement du site ({{hebergeur}}), base de données et comptes (Supabase, données stockées dans l'Union européenne), envoi des e-mails (Resend), protection contre les robots (Cloudflare Turnstile), transporteurs pour la livraison, et, avec votre accord, Google (mesure d'audience et publicité). Elles ne sont jamais vendues.</p>$recipients$,
  $newrecipients$<p>Vos données sont destinées à {{raison_sociale}} et à ses prestataires techniques, qui les traitent pour son compte : base de données et comptes (Supabase, données stockées dans l'Union européenne), envoi des e-mails (Resend), protection contre les robots (Cloudflare Turnstile), transporteurs pour la livraison, et, avec votre accord, Google (mesure d'audience et publicité). Elles ne sont jamais vendues.</p>$newrecipients$
)
where slug = 'confidentialite';

update public.pages
set body_html = replace(
  replace(
    body_html,
    $directory$<li>Vous pouvez vérifier notre entreprise sur l'annuaire officiel des entreprises : SIRET {{siret}}. {{lien_annuaire}}</li>$directory$,
    ''
  ),
  $contact$<li>Une question ? Écrivez-nous à {{email}} ou appelez le {{telephone}}.</li>$contact$,
  $newcontact$<li>Une question ? Écrivez-nous à {{email}}.</li>$newcontact$
)
where slug = 'paiement-securise';
