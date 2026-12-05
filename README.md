# Art Éclat

Galerie d'art contemporain en ligne. Paiement par virement bancaire (carte bancaire ou prépayée affichée « bientôt disponible », voir D34).
Cahier des charges : [docs/SPEC-ART-ECLAT.md](docs/SPEC-ART-ECLAT.md) · Décisions : [docs/DECISIONS.md](docs/DECISIONS.md).

Stack : Next.js 16 (App Router) · TypeScript strict · Tailwind CSS 4 · Supabase · Resend · Vercel.

## Installation locale

Prérequis : Node.js 22 ou plus récent (24 recommandé), npm, git.

1. Installer les dépendances :
   ```bash
   npm install
   npx playwright install chromium
   ```
2. Copier `.env.example` en `.env.local` et le remplir (Supabase à partir de la phase 1).
3. Placer les ressources (non versionnées, voir `.gitignore`) :
   - `ressources/catalogues/` : contenu des ZIP « artgeneration - 1 … 5 » (un dossier par catalogue : `1 - Tableaux`, `2 - Editions d'art`…) ;
   - `ressources/images-site/` : contenu du ZIP « artgeneration - images du site » (avec `manifest.json`).
4. Lancer le site : `npm run dev`, puis ouvrir http://localhost:3000.

## Commandes

| Commande                      | Rôle                                                                                                                                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                 | Serveur de développement                                                                                                                                                                        |
| `npm run build` / `npm start` | Build et serveur de production                                                                                                                                                                  |
| `npm run lint`                | ESLint                                                                                                                                                                                          |
| `npm run typecheck`           | Génère les types des routes Next.js puis vérifie TypeScript                                                                                                                                     |
| `npm test`                    | Tests unitaires (Vitest)                                                                                                                                                                        |
| `npm run test:e2e`            | Tests de parcours (Playwright, ordinateur + mobile). Avec un `npm run dev` déjà lancé sur le port 3001 : `E2E_PORT=3001 npm run test:e2e`                                                       |
| `npm run format`              | Formatage Prettier                                                                                                                                                                              |
| `npm run test:db`             | Tests d'intégration contre Supabase (RLS, droits), lit `.env.local`                                                                                                                             |
| `npm run admin:create`        | Crée ou promeut un compte administrateur (demande e-mail et mot de passe)                                                                                                                       |
| `npm run db:types`            | Régénère `lib/database.types.ts` (après `npx supabase login`)                                                                                                                                   |
| `npm run import:catalogues`   | Importe les œuvres de `ressources/catalogues/` (options : `-- --dry-run`, `-- --only "1 - Tableaux"`, `-- --skip-images`). Rapport : `docs/import-report.md`                                    |
| `npm run import:images-site`  | Envoie les images du site, renseigne les images des collections, crée l'accueil et les menus s'ils sont vides (`-- --reset-content` pour les régénérer). Rapport : `docs/import-report-site.md` |

Les deux imports se relancent sans créer de doublon : `import:catalogues` d'abord, puis `import:images-site`. Une œuvre déjà importée garde son statut et son stock (voir `docs/DECISIONS.md`, D18).

## Base de données (Supabase)

- Projet : `urulvvihjcbazuztvdip` (région Paris). Migrations versionnées dans `supabase/migrations/`.
- **Migration 10 (`20261204000010_paiement_securise.sql`) à marquer comme appliquée** : sa modification a été faite directement dans la base en ligne (le CLI n'était pas connecté). Après `npx supabase login` : `npx supabase migration repair --status applied 20261204000010`. Elle est sans effet si on la rejoue.
- Tests SQL des fonctions de commande, de l'IBAN et des droits : `supabase/tests/rpc_rls.test.sql` (tout est annulé à la fin ; chaque ligne doit afficher `ok = true`).
- Tests unitaires sous Windows : lancer `npm test` depuis PowerShell ou l'invite de commandes. Depuis Git Bash, le dossier est ouvert en `c:` minuscule et Vitest charge deux copies de lui-même (« Cannot read properties of undefined (reading 'config') »).
- Premier administrateur : renseigner `SUPABASE_SERVICE_ROLE_KEY` dans `.env.local`, puis `npm run admin:create`, puis se connecter sur `/connexion`.

## Avancement

- [x] Phase 0 : initialisation du projet
- [x] Phase 1 : fondations (design, Supabase, RLS, compte admin, paramètres bancaires, table des visites)
- [x] Phase 2 : import des œuvres (899 après l'ajout du 04/12), des photos, des images du site, de l'accueil et des menus
- [x] Phase 3 : bandeau d'annonce, en-tête et méga-menus, menu mobile, recherche, pied de page, tiroirs, transitions, WhatsApp, cookies
- [x] Phase 4 : pages collection (`/collections/[slug]`), filtres, tri, densité de grille, pagination, URL partageables, favoris (`/favoris`), page 404
- [x] Phase 5 : fiche œuvre (`/oeuvres/[slug]`), galerie et visionneuse, disponibilité, accordéons, formats de tirage, panier (tiroir), recommandations, barre d'achat mobile, JSON-LD
- [x] Phase 6 : accueil piloté par `home_sections` (carrousel hero, sélections, nouveautés, univers, artiste phare, éditions, OBEY, sculptures, œuvres sur papier, arguments au défilement, qui sommes-nous, 3 étapes, FAQ)
- [x] Phase 7 : panier, checkout, création de commande, instructions de virement, e-mails 1 et A1
- [x] Phase 8 : vie de la commande, facture et certificat, e-mails 2 à 13, espace client, rétractation en ligne
- [x] Phase 9 : back-office complet
- [x] Phase 10 : pages de contenu et légales (`/pages/…`, `/legal/…`, à faire valider), FAQ, contact, artistes, newsletter en double opt-in, sitemap, robots, JSON-LD, GA4 / Google Ads après consentement
- [ ] Phase 11 : finitions et livraison
