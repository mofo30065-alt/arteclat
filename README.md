# Art Éclat

Galerie d'art contemporain en ligne, paiement par virement bancaire.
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

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` / `npm start` | Build et serveur de production |
| `npm run lint` | ESLint |
| `npm run typecheck` | Génère les types des routes Next.js puis vérifie TypeScript |
| `npm test` | Tests unitaires (Vitest) |
| `npm run test:e2e` | Tests de parcours (Playwright, ordinateur + mobile) |
| `npm run format` | Formatage Prettier |

Commandes ajoutées dans les phases suivantes : `npm run import:catalogues`, `npm run import:images-site`, `npm run db:types`, `npm run admin:create`.

## Avancement

- [x] Phase 0 : initialisation du projet
- [ ] Phase 1 : fondations (design, Supabase, RLS, compte admin, paramètres bancaires, table des visites)
- [ ] Phase 2 : import des 550 œuvres
- [ ] Phases 3 à 11 : voir la section 21 du cahier des charges
