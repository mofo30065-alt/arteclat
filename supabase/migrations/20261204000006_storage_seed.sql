-- Art Éclat — 6/6 : stockage, paramètres de démonstration, catalogues (spec 16.7, 17.2, 18.1.1)

-- ---------------------------------------------------------------------------
-- Storage : artworks et site publics (images), documents privé (PDF, URL signées)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('artworks', 'artworks', true), ('site', 'site', true), ('documents', 'documents', false)
on conflict (id) do nothing;

create policy storage_admin_write_public on storage.objects for all to authenticated
  using (bucket_id in ('artworks', 'site') and (select private.is_admin()))
  with check (bucket_id in ('artworks', 'site') and (select private.is_admin()));

create policy storage_admin_read_documents on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Paramètres : valeurs « DÉMO » / [À COMPLÉTER : …] tant que le propriétaire ne les a pas fournies.
-- L'IBAN de démonstration est l'exemple de documentation (clé valide) : bank.is_demo = true
-- tant que update_bank_details n'a pas été appelé ; le site affiche alors un avertissement DÉMO
-- et refuse les commandes en production (phase 7).
-- ---------------------------------------------------------------------------
insert into public.settings (id, data) values (1, $json$
{
  "company": {
    "legal_name": "[DÉMO] Art Éclat",
    "legal_form": "[À COMPLÉTER : forme juridique]",
    "capital": "[À COMPLÉTER : capital social]",
    "siret": "[À COMPLÉTER : SIRET]",
    "rcs": "[À COMPLÉTER : RCS]",
    "vat_number": "[À COMPLÉTER : n° TVA intracommunautaire]",
    "address": "[À COMPLÉTER : adresse du siège]",
    "phone": "[À COMPLÉTER : téléphone]",
    "email": "[À COMPLÉTER : e-mail de contact]",
    "response_hours": "Réponse sous 24 h ouvrées",
    "publication_director": "[À COMPLÉTER : directeur de la publication]",
    "host": "[À COMPLÉTER : hébergeur, adresse et téléphone]"
  },
  "bank": {
    "account_holder": "[DÉMO] ART ECLAT",
    "iban": "FR7630006000011234567890189",
    "bic": "AGRIFRPPXXX",
    "bank_name": "[DÉMO] Banque",
    "is_demo": true,
    "updated_at": null
  },
  "shop": {
    "reservation_days": 7,
    "reminder_after_hours": 48,
    "partial_payment_extension_days": 3,
    "withdrawal_days": 14,
    "shipping_cents": 6000,
    "shipping_rules": {},
    "shipping_delay_label": "3 à 5 jours ouvrés",
    "return_costs_paid_by": null,
    "vat_regime": null,
    "vat_mention": "[À COMPLÉTER : mention TVA validée par l'expert-comptable]",
    "terms_version": "demo-2026-12",
    "show_card_unavailable": false,
    "transparent_header": false
  },
  "contact": {
    "whatsapp_number": null,
    "whatsapp_default_message": "Bonjour, j'ai une question au sujet d'Art Éclat."
  },
  "legal": {
    "mediator_name": "[À COMPLÉTER : médiateur de la consommation]",
    "mediator_url": "[À COMPLÉTER : site du médiateur]"
  },
  "social": { "instagram": null, "facebook": null },
  "announcements": [
    "PAIEMENT PAR VIREMENT SÉCURISÉ — ŒUVRE RÉSERVÉE À VOTRE NOM PENDANT 7 JOURS",
    "LIVRAISON ASSURÉE PARTOUT EN FRANCE — FORFAIT 60 €",
    "ŒUVRES ORIGINALES ET ÉDITIONS LIMITÉES — CERTIFICAT D'AUTHENTICITÉ"
  ],
  "tracking": { "ga4_measurement_id": null, "google_ads_id": null },
  "private": { "notes": "" }
}
$json$::jsonb)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Les 5 catalogues (spec 18.1.1)
-- ---------------------------------------------------------------------------
insert into public.categories (kind, name, slug, heading, sort_order, source_handle) values
  ('catalogue', 'Tableaux', 'tableaux-contemporains', 'Tableaux contemporains', 1, 'tableaux-contemporains'),
  ('catalogue', 'Éditions d''art', 'editions-art', 'Les éditions d''art', 2, 'editions-art'),
  ('catalogue', 'Dessins (œuvres sur papier)', 'dessin-sur-papier', 'Dessins sur papier', 3, 'dessin-sur-papier'),
  ('catalogue', 'Sculptures et supports atypiques', 'sculpture', 'Sculptures et supports atypiques', 4, 'sculpture'),
  ('catalogue', 'Photographies', 'photo', 'Photographies', 5, 'photo')
on conflict (slug) do nothing;
