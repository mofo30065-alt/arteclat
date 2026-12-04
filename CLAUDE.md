# CLAUDE.md — Projet Art Éclat

Ce fichier est lu automatiquement par Claude Code. Il donne les règles de travail ; **le cahier des charges complet est dans `docs/SPEC-ART-ECLAT.md`**. Lis-le en entier avant d'écrire la moindre ligne de code.

## Ce qu'on construit
Art Éclat : galerie d'art contemporain en ligne (tableaux, éditions d'art, dessins sur papier, sculptures, photographies), clientèle française en priorité, **paiement par virement bancaire uniquement**, livraison forfaitaire, back-office complet. Le site de référence pour la structure, l'ambiance et les animations est artgeneration.fr (galerie partenaire). Art Éclat a **sa propre marque** : on reprend la structure et le niveau de finition, pas le logo ni les textes de marque d'Art Génération.

## Stack imposée
- Next.js (App Router) + TypeScript strict + Tailwind CSS
- Supabase : Postgres, Auth, Storage, RLS, fonctions SQL (RPC), cron (pg_cron) ou Edge Functions
- Emails transactionnels : Resend + React Email
- PDF (proforma, facture, certificat) : @react-pdf/renderer
- Animations : CSS + Framer Motion (`motion`), carrousels : Embla Carousel
- Tests : Vitest (unitaires) + Playwright (parcours complets)
- Hébergement cible : Vercel

## Règles de travail
1. Suis les phases de la section « Plan de réalisation » de la spec, dans l'ordre. À la fin de chaque phase, vérifie tous ses critères d'acceptation, lance `npm run lint`, `npm run typecheck` et `npm test`, puis fais un commit `phase-N: …`.
2. Si un projet Art Éclat existe déjà dans ce dossier, commence par la phase 0 (audit) : garde ce qui est conforme, corrige le reste, ne repars pas de zéro sans raison.
3. Tout le texte visible est en **français de France** (typographie française : espace insécable avant « : ; ! ? », guillemets « », prix « 1 350 € »).
4. Aucune donnée inventée présentée comme réelle : pas de faux avis, pas de faux SIRET, pas de fausse adresse. Utilise les placeholders `[À COMPLÉTER : …]` listés dans la spec et centralise-les dans la table `settings`.
5. Les coordonnées bancaires ne sont jamais codées en dur : elles viennent de `settings` (modifiables dans l'admin).
6. Ne jamais exposer la clé `service_role` côté client. Toute écriture sensible passe par une route serveur ou une RPC protégée.
7. Accessibilité : navigation clavier complète (menus, tiroirs, accordéons, galerie), `prefers-reduced-motion` respecté.
8. Quand une décision n'est pas couverte par la spec, choisis l'option la plus simple et la plus rassurante pour l'acheteur, et note-la dans `docs/DECISIONS.md`.

## Ressources fournies (à placer à la racine du projet)
- `ressources/catalogues/` : contenu extrait des ZIP « artgeneration - … .zip » (un dossier par œuvre : `photo-N.jpg`, `fiche.json`, `fiche.txt`).
- `ressources/images-site/` : contenu extrait de « artgeneration - images du site.zip » (+ `manifest.json`).
- `docs/references/captures/` : captures d'écran du site de référence.

## Commandes attendues
`npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm test` · `npm run test:e2e` · `npm run import:catalogues` · `npm run db:types`

## Consignes Next.js de ce projet
@AGENTS.md
