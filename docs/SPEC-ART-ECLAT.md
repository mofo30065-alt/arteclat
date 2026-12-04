# Art Éclat — Cahier des charges complet pour Claude Code

- **Version** : 1.0 — 3 décembre 2026
- **Site de référence analysé** : artgeneration.fr (thème Shopify « Prestige » 11.1, personnalisé)
- **Destinataire** : Claude Code, qui doit pouvoir construire le site du début à la fin à partir de ce seul document.

---

## Sommaire

1. Comment utiliser ce document
2. Contexte, objectifs et différences avec le site de référence
3. Ressources fournies (catalogues, images, captures)
4. Stack technique et architecture
5. Design system (couleurs, typographies, grilles, composants)
6. Animations et interactions
7. Structure globale : en-tête, méga-menus, pied de page
8. Page d'accueil, section par section
9. Pages catalogue (collections) et carte œuvre
10. Fiche œuvre
11. Autres pages publiques (artistes, recherche, favoris, pages de contenu)
12. Parcours d'achat par virement (cœur du projet)
13. Confiance : tout ce qui rassure l'acheteur français
14. Obligations légales françaises à intégrer
15. Espace client
16. Back-office
17. Modèle de données Supabase
18. Import des catalogues et des images
19. Emails transactionnels
20. SEO, performance, accessibilité, mesure d'audience
21. Plan de réalisation par phases (avec critères d'acceptation)
22. Tests de recette
23. Informations à fournir par le propriétaire du site
24. Annexes : textes prêts à l'emploi

---

## 1. Comment utiliser ce document

- Lis le document en entier une première fois, puis exécute les phases de la section 21 dans l'ordre.
- Chaque phase a des critères d'acceptation vérifiables. Une phase n'est terminée que lorsqu'ils passent tous.
- Les valeurs entre crochets `[À COMPLÉTER : …]` sont des informations que le propriétaire doit fournir (liste en section 23). Elles vivent dans la table `settings` et s'éditent dans l'admin ; le site doit fonctionner avec des valeurs de démonstration clairement marquées « DÉMO » tant qu'elles ne sont pas renseignées.
- Les captures du site de référence sont dans `docs/references/captures/`. Les noms de fichiers sont cités dans les sections concernées.
- Toute décision non couverte : option la plus simple et la plus rassurante pour l'acheteur, consignée dans `docs/DECISIONS.md`.

---

## 2. Contexte, objectifs et différences avec le site de référence

### 2.1 Le projet
Art Éclat est une galerie d'art contemporain **100 % en ligne**, partenaire de la galerie Art Génération (Paris et Lyon). Art Éclat propose les mêmes catalogues et les mêmes catégories que son partenaire : tableaux, éditions d'art, dessins (œuvres sur papier), sculptures et supports atypiques, photographies.

### 2.2 Objectifs mesurables
1. Un visiteur français comprend en moins de 10 secondes ce qu'est Art Éclat, que les œuvres sont originales ou en édition limitée avec certificat, et comment il paie.
2. Un acheteur passe commande en 3 étapes maximum après le panier, sans créer de compte obligatoirement.
3. Après la commande, l'acheteur dispose immédiatement (écran + email + PDF) de toutes les informations pour faire son virement sans erreur, et sait exactement ce qui va se passer ensuite.
4. Une pièce unique ne peut jamais être vendue deux fois.
5. L'administrateur confirme un paiement reçu en moins de 30 secondes par commande.

### 2.3 Ce qu'on reprend du site de référence
- L'architecture de navigation (5 entrées de menu avec méga-menus illustrés), l'ordre et le type des sections d'accueil, la fiche œuvre à accordéons, la carte œuvre, le tiroir panier, les filtres de collection.
- L'ambiance : fond gris très clair, typographie capitale espacée pour les titres, images d'œuvres mises en scène dans des intérieurs, beaucoup d'air.
- Les animations : apparition au défilement, carrousels, menu qui apparaît en cascade, transitions de page douces.

### 2.4 Ce qui change pour Art Éclat
| Sujet | Art Génération | Art Éclat |
|---|---|---|
| Marque | Logo et nom Art Génération | Logo et nom Art Éclat `[À COMPLÉTER : logo SVG]`. En attendant : logotype texte « ART ÉCLAT » en Instrument Sans. |
| Galeries physiques | Paris (Marais) et Lyon, retrait possible | Aucune. Pas de retrait. Remplacer partout « Visible en galerie » par l'expédition et la garantie. |
| Paiement | Carte bancaire (Shopify Checkout) | **Virement bancaire uniquement** (SEPA classique ou instantané) |
| Livraison | Calculée au paiement | **Forfait 60 € TTC par commande**, affiché dès la fiche œuvre (montant modifiable dans l'admin) |
| Échange 90 jours, bourse des échanges | Oui | Non repris par défaut. Uniquement le droit légal de rétractation de 14 jours (et éventuelle politique commerciale si le propriétaire en décide une) |
| Multi-pays / multi-devises | Sélecteur pays et langue | Français et euro au lancement. Architecture prête pour d'autres langues (fichiers de traduction) mais sélecteur masqué. |
| Avis clients | Widget avis vérifiés (4,57/5) | Module avis **uniquement avec de vrais avis**. Tant qu'il n'y en a pas, la section est masquée. Jamais de faux avis. |
| Contact | Formulaire, téléphone, galeries | Formulaire + téléphone + **bouton WhatsApp** avec message prérempli (par œuvre sur la fiche) |

### 2.5 Point de vigilance (à valider par le propriétaire)
- **Droits sur les images et textes** : les photos d'œuvres et visuels proviennent du partenaire. Le partenariat doit couvrir leur réutilisation (idéalement par écrit). Les textes descriptifs peuvent être repris tels quels au lancement puis réécrits progressivement pour le référencement (contenu dupliqué = moins bon classement Google).
- **Forfait de 60 € sur des éditions à 20–100 €** : c'est un frein fort à l'achat des petites pièces. Le paramètre `settings.shipping_rules` (section 16.7) permet plus tard des forfaits par type (ex. éditions roulées en tube) sans changer le code. Valeur par défaut : 60 € pour tout.
- **Option « Carte bancaire temporairement indisponible »** : afficher un moyen de paiement grisé suggère un problème technique et fait baisser la confiance. Elle existe en paramètre (`show_card_unavailable`), **désactivée par défaut**. Le virement est présenté comme un choix délibéré, sûr et gratuit.

---

## 3. Ressources fournies

### 3.1 Catalogues d'œuvres (`ressources/catalogues/`)
Le propriétaire extrait tous les ZIP « artgeneration - … .zip » dans ce dossier. La structure obtenue :

```
ressources/catalogues/
  1 - Tableaux/
    001 - masque à gaz - MISS FUCK/
      photo-1.jpg  photo-2.jpg  …  (pleine résolution, ~1600–2000 px)
      fiche.txt                     (lisible par un humain)
      fiche.json                    (à utiliser pour l'import)
    …
    _index Tableaux.csv             (récapitulatif, séparateur ;)
  2 - Editions d'art/
  3 - Dessins sur papier/
  4 - Sculptures et supports atypiques/
  5 - Photographies/
```

Le même dossier d'œuvre peut apparaître dans deux ZIP (cas d'un « complément ») : en extrayant tout au même endroit, les dossiers fusionnent. L'import doit être **idempotent** (clé = `url` d'origine).

Format de `fiche.json` :
```json
{
  "titre": "masque à gaz",
  "artiste": "MISS FUCK",
  "type": "Tableau",
  "prix": "450.00",
  "prix_barre": null,
  "disponible": "Oui",              // ou "Non (vendu)"
  "reference": "N11096-TA-60x60-U", // SKU (peut être vide)
  "catalogue": "Tableaux",
  "tags": ["format-moyen", "street-art", "…"],
  "url": "https://artgeneration.fr/products/…",
  "description_html": "<p>Œuvre originale · Pièce unique …</p>",
  "description_texte": "Œuvre originale · Pièce unique\nAEROSOL, ACRYLIQUE…\n▪ Dimensions : 60 × 60 cm …",
  "photos": [{ "fichier": "photo-1.jpg", "largeur": 1658, "hauteur": 1666, "source": "https://…" }],
  "variantes": [{ "titre": "Default Title", "prix": "450.00", "sku": "…", "disponible": true }]
}
```

La description contient des informations structurées à extraire par expressions régulières (voir section 18.3) : nature (« Œuvre originale · Pièce unique » ou « Édition limitée … exemplaires »), technique, support, dimensions, format, signature, certificat.

### 3.2 Images du site (`ressources/images-site/`)
Contenu du ZIP « artgeneration - images du site.zip » :
```
00-logo-favicon/          logo de référence (NE PAS utiliser comme logo Art Éclat), favicon, image de partage
accueil/01-header-mega-menu/   visuels des méga-menus (formats, éditions, artistes, carte cadeau)
accueil/03-slideshow-hero/     4 visuels du carrousel d'accueil (+ versions -MOBILE)
accueil/04-selections-noel/    3 visuels « sélections » (intérieurs mis en scène)
accueil/06-univers-artistiques/ 6 visuels d'univers (figuratif, portraits, abstrait, street art, art brut, pop art)
accueil/08-editions-art/       5 visuels « éditions d'art » par artiste
accueil/10-sculptures-objets/  3 visuels sculpteurs
accueil/11-oeuvres-sur-papier/ 5 visuels artistes papier
accueil/12-arguments-scroll/ … accueil/14-nos-galeries/
categories/               une image par collection (nom de fichier = identifiant de la collection, ex. tableaux-abstraits.jpg)
page-artistes/            vignettes de la page « Nos artistes »
icones-svg/               icônes de l'en-tête et de la réassurance
manifest.json / manifest.csv   pour chaque fichier : section, texte alternatif, lien d'origine, titre, nombre d'œuvres
```
Utilise `manifest.json` pour retrouver à quelle section et à quel lien correspond chaque image. Les liens d'origine (`/collections/…`) se transposent tels quels en routes Art Éclat (`/collections/[slug]`).

### 3.3 Captures de référence (`docs/references/captures/`)
Captures d'écran du site de référence (bureau, fenêtre de 1366 px réduite à 75 %) :
`01-accueil-haut` · `02-mega-menu-tableaux` · `03-accueil-selections` · `04-accueil-nouveautes` · `05-accueil-univers` · `06-accueil-artiste-phare` · `07-accueil-editions-art` · `08-accueil-obey` · `09-accueil-arguments-scroll` · `10-pied-de-page` · `11-collection-haut` · `12-collection-grille` · `13-collection-filtres` · `14-fiche-oeuvre-haut` · `15-fiche-oeuvre-boutons` · `16-fiche-oeuvre-accordeon` · `17-tiroir-panier` · `18-page-artistes`.
Elles servent de **modèle visuel** : reproduire la mise en page, l'espacement et la hiérarchie, avec la marque Art Éclat (pas le logo, le sélecteur pays/langue ni les mentions de galeries physiques visibles sur les captures).

---

## 4. Stack technique et architecture

### 4.1 Choix
| Besoin | Choix |
|---|---|
| Framework | Next.js 15+ (App Router, Server Components, Server Actions) |
| Langage | TypeScript strict |
| Style | Tailwind CSS, variables CSS pour les jetons de design |
| Base de données / Auth / Fichiers | Supabase (Postgres 15+, Auth par lien magique + mot de passe, Storage) |
| Tâches planifiées | `pg_cron` (relances, expiration des réservations) appelant une route API protégée ou une Edge Function |
| Emails | Resend + React Email (expéditeur `[À COMPLÉTER : commandes@domaine]`) |
| PDF | `@react-pdf/renderer` (proforma, facture, certificat d'authenticité) |
| QR code de virement | `qrcode` (génération côté serveur du QR « EPC069-12 ») |
| Carrousels | Embla Carousel |
| Animations | CSS (transitions, keyframes) + `motion` (Framer Motion) pour les cas complexes |
| Validation | Zod (formulaires et routes) + React Hook Form |
| Tests | Vitest, Playwright |
| Images | `next/image` avec le chargeur Supabase Storage (transformations) ou images servies depuis `public/` pour le décor |

### 4.2 Arborescence attendue
```
app/
  (boutique)/
    page.tsx                          accueil
    collections/[slug]/page.tsx       catalogue / collection
    oeuvres/[slug]/page.tsx           fiche œuvre
    artistes/page.tsx                 liste des artistes
    artistes/[slug]/page.tsx          page artiste
    recherche/page.tsx
    favoris/page.tsx
    panier/page.tsx
    commande/page.tsx                 checkout (1 page, 3 blocs)
    commande/confirmation/[numero]/page.tsx   instructions de virement
    compte/…                          espace client
    renoncer-au-contrat/page.tsx      fonction de rétractation en ligne
    pages/[slug]/page.tsx             pages de contenu (FAQ, paiement, livraison…)
    legal/[slug]/page.tsx             CGV, mentions légales, confidentialité, cookies
  admin/…                             back-office (protégé, rôle admin)
  api/…                               routes (cron, webhooks, PDF)
components/
  layout/ (Header, MegaMenu, AnnouncementBar, Footer, CartDrawer, SearchDrawer, MobileMenu)
  home/   (une composante par section d'accueil)
  catalog/ (ProductCard, FiltersDrawer, Toolbar, Pagination)
  product/ (Gallery, Lightbox, ProductInfo, Accordions, Reassurance)
  checkout/ (Steps, Summary, BankTransferInstructions, EpcQrCode, CopyField)
  ui/ (Button, Badge, Accordion, Drawer, Dialog, Reveal, Carousel, Price…)
lib/ (supabase, money, format, i18n, seo, emails, pdf, orders)
emails/ (gabarits React Email)
scripts/ (import-catalogues.ts, import-images-site.ts)
supabase/migrations/ (SQL versionné)
tests/ (unit, e2e)
docs/ (cette spec, DECISIONS.md, references/)
```

### 4.3 Variables d'environnement
```
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=          # serveur uniquement
RESEND_API_KEY=
EMAIL_FROM="Art Éclat <commandes@…>"
ADMIN_NOTIFICATION_EMAIL=
CRON_SECRET=                         # protège /api/cron/*
NEXT_PUBLIC_GA_MEASUREMENT_ID=       # optionnel
NEXT_PUBLIC_GOOGLE_ADS_ID=           # optionnel
```
Fournir `.env.example` complet et un `README.md` d'installation pas à pas (création du projet Supabase, migrations, import, lancement).

---

## 5. Design system

Relevé sur le site de référence (thème Prestige). Tous les jetons sont des variables CSS dans `app/globals.css` et exposés à Tailwind.

### 5.1 Couleurs
| Jeton | Valeur | Usage |
|---|---|---|
| `--bg` | `#EFEFEF` (rgb 239 239 239) | fond principal des pages et sections |
| `--bg-alt` | `#FFFFFF` | sections alternées (en-tête, éditions d'art, blocs de contenu), cartes de libellé sur images |
| `--bg-dark` | `#1C1C1C` | bandeau de sections sombres (ex. « Sélections »), pied de page éventuel |
| `--text` | `#1C1C1C` | texte principal |
| `--text-muted` | `#5C5C5C` | métadonnées (type, dimensions) |
| `--border` | `#CFCFCF` | séparateurs, contours de champs |
| `--btn-bg` / `--btn-text` | `#1C1C1C` / `#FFFFFF` | bouton principal |
| `--btn-secondary-bg` | `#F8F3F2` | bouton secondaire « Ajouter à ma sélection » (rose très pâle) |
| `--badge-sold-bg` | `#EFEFEF` + bordure `#CFCFCF` | badge « VENDU » |
| `--success` | `#1F7A4D` | « Paiement reçu », « Bénéficiaire vérifié » |
| `--warning` | `#B26A00` | « En attente de virement », compte à rebours de réservation |
| `--error` | `#B3261E` | erreurs de formulaire |

Pas d'autre couleur d'accent : ce sont les œuvres qui apportent la couleur.

### 5.2 Typographies (Google Fonts via `next/font`)
- **Titres** : *Instrument Sans*, graisse 400, **CAPITALES**, interlettrage `0.06em`.
  - H1 page : 28–32 px (bureau), 22–24 px (mobile)
  - H2 section : ~28 px (bureau) / 20 px (mobile)
  - Sur-titre de section (ex. « – LIMITÉES ET NUMÉROTÉES – ») : 12–13 px, capitales, interlettrage 0.12em, encadré de tirets cadratins.
- **Texte** : *Nunito*, 14 px sur le site de référence. Pour Art Éclat : **15 px** (meilleure lisibilité), interligne 1.6.
- Libellés de boutons : Nunito 600, capitales, 13–14 px, interlettrage 0.1em.
- Carte œuvre : titre de l'œuvre en capitales 12–13 px gris foncé ; **nom de l'artiste en gras capitales 14 px** ; ligne « Tableau – 60 × 60 cm » 13 px ; prix 13–14 px.

### 5.3 Grilles et espacements
- Conteneur pleine largeur, marges latérales : 48 px (≥ 1280 px), 32 px (tablette), 16 px (mobile).
- Espacement vertical entre sections : 96 px bureau / 56 px mobile.
- Grilles :
  - Collection : 4 colonnes (bureau, réglable 2/3/4 via la barre d'outils), 2 colonnes (mobile), gouttière 24–32 px.
  - Univers artistiques : 3 colonnes de visuels paysage (ratio ~ 8:7), 1 colonne en mobile.
  - Carrousels d'œuvres : 5–6 cartes visibles bureau, 1,6 carte visible mobile (on voit la suivante).
- Rayons : boutons 6 px ; étiquettes blanches posées sur les visuels 8 px ; images sans arrondi.

### 5.4 Composants de base
- **Bouton principal** : fond noir, texte blanc capitales, hauteur 48 px, padding 0 32 px. Survol : légère montée de luminosité + effet de remplissage (voir 6.6).
- **Bouton secondaire** : fond `--btn-secondary-bg`, icône cœur + texte en casse normale (« Ajouter à ma sélection »).
- **Étiquette sur image** (univers, sélections, éditions) : rectangle blanc arrondi, texte capitales espacé, centré en bas de l'image (à ~15 % du bas). Variante sombre semi-transparente sur fond sombre (« DE L'ART À MOINS DE 60 € »).
- **Badge VENDU / RÉSERVÉE** : en haut à gauche de l'image, 11 px capitales, fond clair, bordure fine.
- **Icône favoris** : cercle blanc 36 px avec cœur noir, posé en bas à gauche de l'image de la carte.
- **Accordéon** : titre gras 14 px à gauche, « + » à droite qui pivote en « – » ; séparateur fin entre les éléments.
- **Champs** : hauteur 48 px, bordure `--border`, fond blanc, étiquette au-dessus, message d'erreur en dessous.
- **Prix** : format français `1 350 €` (espace insécable fine U+202F comme séparateur de milliers, espace insécable avant €). Utiliser `Intl.NumberFormat('fr-FR', { style:'currency', currency:'EUR', maximumFractionDigits: 0 })` quand le prix est rond, 2 décimales sinon.

---

## 6. Animations et interactions

Relevé du site de référence : réglages du thème `showPageTransition: true`, `staggerMenuApparition: true`, classes `features--button-transition` et `features--zoom-image`, attribut `reveal-on-scroll` sur 10 sections, carrousel d'accueil en lecture automatique toutes les 4 s. À reproduire ainsi :

| # | Animation | Où | Spécification |
|---|---|---|---|
| 6.1 | Transition de page | Toutes les navigations internes | Fondu de sortie 150 ms + fondu d'entrée 250 ms du `<main>` (opacité 0→1, translation Y 8 px→0), easing `cubic-bezier(0.25, 0.1, 0.25, 1)`. L'en-tête ne bouge pas. |
| 6.2 | Apparition au défilement (« reveal ») | Chaque section d'accueil, grilles, fiches | Quand 15 % de l'élément entre dans la fenêtre : opacité 0→1, Y 24 px→0, 600 ms, `cubic-bezier(0.215, 0.61, 0.355, 1)`. Dans une grille, **cascade** de 80 ms entre éléments (max 8). Une seule fois par élément. Composant `<Reveal>` basé sur IntersectionObserver. |
| 6.3 | Carrousel d'accueil (hero) | Section 8.3 | 4 diapositives plein écran, lecture auto **4 s**, pause au survol et quand l'onglet est caché, glissement au doigt, transition en fondu-zoom (image 1.06→1, 1 s). Points de navigation en bas à droite. Bouton rond « ↓ » centré en bas qui fait défiler doucement jusqu'à la section suivante. |
| 6.4 | En-tête au-dessus du hero | Accueil | Sur la référence, l'en-tête reste **blanc et opaque** au-dessus du carrousel (le thème permet un en-tête transparent mais il n'est pas utilisé). Garder l'en-tête blanc ; prévoir l'option « transparent sur le hero » désactivée dans `settings`. |
| 6.5 | En-tête collant intelligent | Toutes pages | Collé en haut. Se masque en défilant vers le bas (translation −100 %, 300 ms) et réapparaît dès qu'on remonte. |
| 6.6 | Boutons | Tous | Effet de remplissage : un pseudo-élément balaie le bouton de gauche à droite au survol (300 ms) en éclaircissant légèrement le fond. Focus clavier visible (contour 2 px décalé). |
| 6.7 | Zoom image au survol | Cartes œuvres, visuels d'univers, sélections | Image `scale(1.04)` en 600 ms au survol du conteneur (le conteneur masque le débordement). Sur la carte œuvre, si la 2e photo existe (souvent une mise en situation), **fondu vers la 2e photo** au survol (300 ms). |
| 6.8 | Méga-menu | En-tête bureau | Ouverture au survol (délai 100 ms) ou au clic/clavier. Panneau qui glisse de −8 px et apparaît en fondu (200 ms). **Les liens apparaissent en cascade** (40 ms d'écart, opacité + Y 6 px). Les visuels du menu apparaissent juste après les liens. Fermeture à la sortie de la souris (délai 200 ms) ou Échap. Fond de page assombri léger (overlay 20 %). |
| 6.9 | Bandeau d'annonce | Haut de page | Messages en carrousel avec flèches ‹ › ; défilement auto toutes les 5 s, fondu horizontal. |
| 6.10 | Tiroirs (panier, filtres, recherche, menu mobile) | — | Panneau latéral (droite pour panier/filtres, gauche pour menu mobile, haut pour recherche) : translation 100 %→0 en 350 ms `cubic-bezier(0.645, 0.045, 0.355, 1)`, overlay noir 40 % en fondu, piégeage du focus, Échap pour fermer, défilement du corps bloqué. |
| 6.11 | Ajout au panier | Fiche œuvre | Le bouton affiche un indicateur de chargement, puis le tiroir panier s'ouvre avec l'œuvre ajoutée ; le compteur du panier dans l'en-tête fait un petit rebond (scale 1→1.2→1, 300 ms). |
| 6.12 | Accordéons | Fiche œuvre, FAQ | Hauteur animée (250 ms), « + » pivote de 45° pour devenir « × » ou passe à « – ». |
| 6.13 | Carrousels d'œuvres | Sections d'accueil | Défilement horizontal avec accroche (scroll-snap), flèches rondes qui apparaissent au survol de la section, barre de progression fine sous le carrousel en mobile. |
| 6.14 | Section « + 100 artistes / arguments » | Accueil 8.12 | Texte à gauche qui change au défilement pendant que les images à droite se succèdent (défilement « collant » : l'image reste fixe pendant que les textes défilent), points de navigation. |
| 6.15 | Pop-up newsletter | Une fois par visiteur | Apparaît après 20 s ou 50 % de défilement, jamais sur les pages commande/compte ; fermeture mémorisée 30 jours (localStorage avec try/catch). |
| 6.16 | Copier dans le presse-papiers | Page d'instructions de virement | Au clic sur « Copier », l'icône devient une coche verte 2 s et un message « IBAN copié » s'annonce aux lecteurs d'écran (`aria-live`). |
| 6.17 | Squelettes de chargement | Grilles, recherche | Rectangles gris animés (shimmer 1,2 s) pendant le chargement. |

**Mouvement réduit** : si `prefers-reduced-motion: reduce`, supprimer translations, zooms, cascades et lecture automatique ; garder uniquement des fondus de 150 ms.

---

## 7. Structure globale : en-tête, méga-menus, pied de page

Captures : `01-accueil-haut.jpg`, `02-mega-menu-tableaux.jpg`, `10-pied-de-page.jpg`.

### 7.1 Bandeau d'annonce (au-dessus de l'en-tête)
Fond blanc, texte 11–12 px capitales, carrousel de messages éditables dans l'admin. Messages par défaut :
1. « PAIEMENT PAR VIREMENT SÉCURISÉ — ŒUVRE RÉSERVÉE À VOTRE NOM PENDANT 7 JOURS »
2. « LIVRAISON ASSURÉE PARTOUT EN FRANCE — FORFAIT 60 € »
3. « ŒUVRES ORIGINALES ET ÉDITIONS LIMITÉES — CERTIFICAT D'AUTHENTICITÉ »

### 7.2 En-tête (bureau)
Hauteur ~100 px, fond blanc, sur 2 rangées possibles :
- **Gauche** : logo Art Éclat (hauteur 40 px), lien vers l'accueil.
- **Centre-gauche** : navigation principale en capitales 12 px espacées : `LES ŒUVRES` · `TABLEAUX` · `ÉDITIONS D'ART` · `NOS ARTISTES` · `CARTE CADEAU`.
- **Droite** : icônes compte, recherche, favoris (cœur, avec compteur), panier (sac, avec compteur). Le sélecteur pays/langue du site de référence n'est pas affiché au lancement.

### 7.3 Contenu des méga-menus
Chaque méga-menu = colonne de liens à gauche (préfixés d'un tiret « – ») + 1 à 4 visuels cliquables à droite avec titre capitales et sous-titre. Les visuels sont dans `ressources/images-site/accueil/01-header-mega-menu/`.

| Menu | Liens | Visuels (titre / sous-titre / lien) |
|---|---|---|
| LES ŒUVRES | Tableaux · Éditions d'art · Sculptures et supports atypiques · Dessins (œuvres sur papier) · Photographies | « SCULPTEUR : MICHADU » / « Un artiste à collectionner » / `/collections/michadu` ; « ÉDITIONS D'ART » / « Pour des budgets encore plus accessibles… » / `/collections/editions-art` |
| TABLEAUX | Titre de colonne « DES ENVIES » : Envie de couleurs · Abstraits · Street art · Moins de 300 € | 4 visuels de format : « PETIT FORMAT », « MOYEN FORMAT », « GRAND FORMAT », « TRÈS GRAND FORMAT » → `/collections/petit-format` etc. |
| ÉDITIONS D'ART | Titre « DES CENTAINES D'ÉDITIONS » : À moins de 50 € · À moins de 100 € | « Miss. Tic » / « Une grande artiste française » ; « Chuck Sperry » / « Présent dans les musées » ; « Des signatures d'artistes » / « Pour les plus petits budgets » |
| NOS ARTISTES | Tous les artistes · artistes mis en avant (3 liens éditables) | 3 visuels d'artistes (éditables dans l'admin) |
| CARTE CADEAU | Texte court + lien vers la carte cadeau | 1 visuel |

Les menus sont **éditables dans l'admin** (table `menus`, section 17) : liens, visuels, ordre.

### 7.4 En-tête mobile (< 1024 px)
Icône menu (gauche), logo (centre), recherche + panier (droite). Le menu mobile est un tiroir plein écran depuis la gauche : liste des 5 entrées ; toucher une entrée fait glisser un sous-panneau avec ses liens et visuels (bouton « ‹ Retour »). En bas du tiroir : compte, favoris, contact WhatsApp.

### 7.5 Recherche
Tiroir depuis le haut avec champ large. Résultats instantanés après 2 caractères (anti-rebond 250 ms) : 6 œuvres (vignette, artiste, titre, prix) + artistes correspondants + lien « Voir tous les résultats ». Recherche Postgres plein texte (`tsvector` français, insensible aux accents via `unaccent`) sur titre, artiste, technique, tags.

### 7.6 Pied de page
1. **Bande de réassurance** (4 colonnes avec icône, titre capitales, phrase) — reprise de la section `text-with-icons` :
   - LIVRAISON ASSURÉE — « Emballage adapté aux œuvres, transport assuré. »
   - PAIEMENT PAR VIREMENT — « Gratuit, sécurisé, sans partage de données bancaires. »
   - 14 JOURS POUR CHANGER D'AVIS — « Droit de rétractation en ligne en 2 clics. »
   - CONSEILS D'EXPERTS — « Une question ? Écrivez-nous sur WhatsApp. »
2. **Zone de liens sur fond `--bg`, 4 colonnes** (capture `10-pied-de-page.jpg`) ; la 1re colonne est la **newsletter** : titre « NEWSLETTER », phrase, champ e-mail, bouton noir « S'INSCRIRE », case de consentement explicite non pré-cochée, lien vers la politique de confidentialité.
3. **Colonnes de liens** (titres 12 px capitales, liens 13 px gris foncé, interligne généreux) :
   - ART ÉCLAT : Qui sommes-nous · Comment acheter · Paiement par virement · Livraison · FAQ · Contact
   - ARTISTES : Tous les artistes · Artistes peintres · Photographes · Sculpteurs · Éditions d'art
   - GALERIES THÉMATIQUES : Tableaux abstraits · Street art · Grands formats · Tableaux pour salon
   - INFORMATIONS LÉGALES : CGV · Mentions légales · Confidentialité · Cookies (+ lien « Gérer mes cookies ») · **Renoncer au contrat ici**
4. **Ligne basse** : « © 2026 Art Éclat », moyens de paiement acceptés (« Virement bancaire SEPA »), réseaux sociaux.

---

## 8. Page d'accueil, section par section

Captures : `01-accueil-haut.jpg` et `03-…` à `09-accueil-arguments-scroll.jpg`. Ordre relevé sur le site de référence (22 sections Shopify) et adaptation Art Éclat. **Chaque section est un composant indépendant dont le contenu (titres, visuels, collection source, liens) vient de la table `home_sections`**, éditable dans l'admin, avec activation/désactivation et ordre par glisser-déposer.

| # | Section (référence) | Contenu Art Éclat | Visuels (`ressources/images-site/…`) |
|---|---|---|---|
| 8.1 | Bandeau d'annonce | voir 7.1 | — |
| 8.2 | En-tête | voir 7.2 (blanc, opaque) | — |
| 8.3 | **Carrousel hero** (4 diapositives, plein écran ~85 vh) | Chaque diapositive : visuel, titre capitales blanc (ex. « OBEY – SHEPARD FAIREY »), bouton blanc « VOIR LA COLLECTION ». Le titre est entouré d'un cadre fin blanc. Version mobile distincte (portrait). | `accueil/03-slideshow-hero/` (+ `-MOBILE`) |
| 8.4 | **Sélections** (fond sombre) | Sur-titre « – LIVRAISON ASSURÉE – », titre (ex. « NOS SÉLECTIONS »), 3 visuels d'intérieurs avec étiquette : « DE L'ART À MOINS DE 60 € », « DES CADEAUX SOUS 350 € », « DES IDÉES SANS LIMITES ». | `accueil/04-selections-noel/` |
| 8.5 | **Nouveautés** (carrousel d'œuvres) | Titre « NOUVEAUTÉS : TOUT JUSTE ARRIVÉES ! », 6–12 œuvres les plus récentes disponibles, bouton « VOIR TOUTES LES ŒUVRES ». | cartes œuvres |
| 8.6 | **Univers artistiques** (grille 3×2) | Titre « EXPLOREZ NOS UNIVERS ARTISTIQUES », 6 visuels d'intérieurs avec étiquette blanche : Tableaux figuratifs · Portraits peintures · Tableaux abstraits · Tableaux street-art · Art brut · Peinture pop art. | `accueil/06-univers-artistiques/` |
| 8.7 | **Artiste phare** (carrousel) | Sur-titre « – RETOUR EN ENFANCE IMMÉDIAT – », titre « RICO SAB, NOTRE ARTISTE PEINTRE PHARE », 5 œuvres de l'artiste, bouton « DÉCOUVRIR LES TABLEAUX ». Artiste choisi dans l'admin. | cartes œuvres |
| 8.8 | **Éditions d'art** (fond blanc, 5 colonnes) | Sur-titre « – LIMITÉES ET NUMÉROTÉES – », titre « LES ÉDITIONS D'ART », sous-titre « Découvrez nos éditions », 5 visuels portrait avec étiquette du nom d'artiste (Samsofy, Atsuko Ishii, Shuz, Philippe Achermann, Dugudus). | `accueil/08-editions-art/` |
| 8.9 | **Artiste iconique** (grille 4) | Sur-titre « – ICONIQUE – », titre « OBEY – SHEPARD FAIREY », 4 éditions, bouton « DÉCOUVRIR LA COLLECTION ». | cartes œuvres |
| 8.10 | **Sculptures & objets d'art** (3 colonnes) | Sur-titre « – EN MÉTAL, CASSETTES AUDIO, CANETTES ET SPRAY – », titre « NOS SCULPTURES & OBJETS D'ART », 3 visuels d'artistes (Michadu, Mister Melody, Me Lata). | `accueil/10-sculptures-objets/` |
| 8.11 | **Œuvres sur papier** (5 colonnes) | Sur-titre « – DESSIN, PEINTURE, TEXTE – », titre « NOS ŒUVRES SUR PAPIER », 5 visuels d'artistes. | `accueil/11-oeuvres-sur-papier/` |
| 8.12 | **Arguments au défilement** (grande image de fond assombrie plein écran, carte image blanche à gauche, texte blanc centré à droite) | 4 blocs, chacun titre + 2 paragraphes + bouton : « + 100 ARTISTES » ; « ŒUVRES AUTHENTIFIÉES » (certificat) ; « À PARTIR DE 20 € » ; « **PAYER PAR VIREMENT, EN TOUTE SÉRÉNITÉ** » (remplace « 90 jours pour changer » : explique réservation 7 jours + virement gratuit + 14 jours de rétractation). | `accueil/12-arguments-scroll/` + visuels d'œuvres |
| 8.13 | **Qui sommes-nous** (image + texte) | Titre « ART ÉCLAT, GALERIE D'ART CONTEMPORAIN EN LIGNE », 3 paragraphes (annexe 24.1), lien « EN SAVOIR PLUS ». | `accueil/13-qui-sommes-nous/` |
| 8.14 | ~~Nos galeries~~ → **Comment acheter en 3 étapes** | 3 colonnes illustrées : ① « Choisissez votre œuvre » ② « Commandez, elle est réservée à votre nom » ③ « Faites votre virement, nous expédions ». Lien « Tout savoir sur le paiement par virement ». | icônes / visuels d'œuvres |
| 8.15 | Instagram | Optionnel (masqué au lancement) : grille de 6 dernières publications si un compte est relié. | — |
| 8.16 | **Avis clients** | Masqué tant qu'il n'y a aucun avis réel publié dans l'admin. | — |
| 8.17 | **FAQ courte** (accordéons) | 4–6 questions : « Comment fonctionne le paiement par virement ? », « Combien de temps l'œuvre m'est-elle réservée ? », « Quels sont les délais de livraison ? », « Les œuvres sont-elles authentiques ? », « Puis-je changer d'avis ? ». Réponses en annexe 24.3. | — |
| 8.18 | **Texte SEO** (accordéons) | Titre « ART ÉCLAT, GALERIE D'ART CONTEMPORAIN EN LIGNE », 4 accordéons de contenu éditorial (galerie accessible, sélection d'œuvres, artistes, comment choisir une œuvre). | — |
| 8.19 | Réassurance + pied de page | voir 7.6 | `icones-svg/` |

Sections dupliquées vides relevées sur la référence (`featured_collections_iFKT3F`, blocs sans contenu) : ne pas reproduire.

---

## 9. Pages catalogue (collections) et carte œuvre

Captures : `11-collection-haut.jpg`, `12-collection-grille.jpg`, `13-collection-filtres.jpg`.

### 9.1 Types de collections
Le site de référence compte 180 collections qui se recoupent. Art Éclat garde le même principe : une œuvre appartient à plusieurs collections.

| Type (`categories.kind`) | Exemples | Règle d'appartenance |
|---|---|---|
| `catalogue` | Tableaux, Éditions d'art, Dessins sur papier, Sculptures et supports atypiques, Photographies | Une seule par œuvre (champ `catalogue` de la fiche) |
| `theme` | Tableaux abstraits, Street art, Pop art, Art brut, Figuratif, Portraits, Couleurs vives/douces | Manuelle ou par tags |
| `format` | Petit, Moyen, Grand, Très grand format | Automatique depuis le tag `format-*` ou les dimensions (voir 18.4) |
| `prix` | Moins de 300 €, Éditions à moins de 50 € / 100 € | **Automatique** (règle sur le prix, vue SQL) |
| `artiste` | Une collection par artiste | Automatique (`artist_id`) |
| `selection` | Nouveautés, Sélections, Artiste phare | Manuelle (ordre libre) ou automatique (Nouveautés = 30 derniers ajouts disponibles) |

Les images de collection sont dans `ressources/images-site/categories/<identifiant>.jpg`.

### 9.2 Structure de la page collection (`/collections/[slug]`)
1. Fil d'Ariane discret (11 px capitales gris) : « ACCUEIL / ŒUVRES / TABLEAUX CONTEMPORAINS ».
2. Titre H1 centré capitales.
3. Sous-titre H2 (phrase d'accroche, capitales, 16 px).
4. Texte d'introduction SEO (2–3 paragraphes, mots-clés en gras) **replié** au-delà de 4 lignes avec dégradé et lien souligné « En lire plus » / « Réduire ».
5. **Barre d'outils collante** (sous l'en-tête, bordures haute et basse) :
   - à gauche : 3 icônes de densité de grille (2 / 3 / 4 colonnes ; 1 / 2 en mobile) ;
   - au centre : nombre d'œuvres (« 2 485 ŒUVRES ») ;
   - à droite : « TRIER PAR ⌄ » (liste déroulante) et « FILTRER » (ouvre le tiroir des filtres).
6. Grille de cartes œuvres (9.4).
7. Pagination numérotée « 1 2 3 … 26 » + flèches. 48 œuvres par page. Les paramètres de filtre/tri/page sont dans l'URL (partageable, indexation contrôlée : `noindex` sur les combinaisons de filtres).
8. Section « Œuvres récemment consultées » (si historique).

### 9.3 Filtres et tri (tiroir droit)
Facettes relevées sur la référence, à reproduire :
- **Disponibilité** : interrupteur « En stock uniquement » (activé par défaut : les œuvres vendues ne s'affichent que si on le désactive).
- **Prix** : curseur double (min/max) + 2 champs numériques en €.
- **Familles d'œuvres** : Tableau, Édition d'art, Dessin, Sculpture, Photographie (avec compteurs).
- **Tailles** : Petit format (483), Moyen (520), Grand (864), Très grand (283) — avec compteurs.
- Ajouts Art Éclat : **Artiste** (liste avec recherche), **Style** (thèmes), **Orientation** (portrait / paysage / carré, calculée depuis les dimensions), **Pièce unique / Édition limitée**.
- Présentation (référence) : tiroir droit titré « FILTRES », chaque facette est un accordéon (titre capitales 12 px + chevron), bouton noir pleine largeur en bas. Amélioration Art Éclat : boutons « Effacer » et « Voir les 2 485 œuvres » (compteur mis à jour en direct) au lieu d'un simple « Appliquer ».
- Filtres actifs affichés en pastilles au-dessus de la grille (× pour retirer).

**Tri** : Pertinence (ordre manuel de la collection) · Nouveautés · Prix croissant · Prix décroissant · Dimensions (plus grandes d'abord).

### 9.4 Carte œuvre (`ProductCard`)
Relevée sur la référence (`product-card` + classes `ag-collection-card-*`) :
- Zone image de hauteur fixe par ligne ; l'image garde **ses proportions réelles** (pas de recadrage), alignée en bas, centrée horizontalement : un petit tableau paraît petit, une grande toile paysage paraît large. C'est un élément clé de l'esthétique galerie.
- Survol : zoom léger + fondu vers la 2e photo (mise en situation) si elle existe.
- Bouton cœur (favori) en bas à gauche de l'image (cercle blanc).
- Badge « VENDU » ou « RÉSERVÉE » en haut à gauche.
- Sous l'image, centré :
  - TITRE DE L'ŒUVRE (capitales, 12–13 px, gris foncé)
  - **NOM DE L'ARTISTE** (gras, capitales, 14 px)
  - « Tableau – 130 × 97 cm » (13 px)
  - Prix « 1 350 € » (barré + nouveau prix si `compare_at_price`)
- Toute la carte est cliquable (lien vers la fiche), le cœur est un bouton séparé.

---

## 10. Fiche œuvre (`/oeuvres/[slug]`)

Captures : `14-fiche-oeuvre-haut.jpg`, `15-fiche-oeuvre-boutons.jpg`, `16-fiche-oeuvre-accordeon.jpg`, `17-tiroir-panier.jpg`.

### 10.1 Mise en page bureau (2 colonnes, ~60/40)
**Colonne gauche – galerie**
- Miniatures verticales à gauche (60 px de large, bordure noire sur la miniature active).
- Image principale grande, proportions réelles.
- Clic sur l'image : visionneuse plein écran (zoom pincé/molette, glisser, flèches, Échap).
- Ordre des photos : photo de face → mise en situation dans un intérieur → détails / tranche → dos et signature (ordre du dossier `photo-1…N`).
- Bouton cœur posé en bas à gauche de l'image principale.

**Colonne droite – informations** (collante pendant le défilement de la galerie)
1. Nom de l'artiste (lien vers sa page) + bouton contour « 🔔 Suivre » (alerte e-mail quand l'artiste a une nouvelle œuvre ; demande l'e-mail si non connecté).
2. Titre de l'œuvre (capitales).
3. « Prix : 450 € » + mention discrète « TVA incluse — Livraison assurée : 60 € » (montant depuis `settings`).
4. Séparateur.
5. **Résumé structuré** (extrait de la description) :
   - **Œuvre originale · Pièce unique** (ou « Édition limitée à 50 exemplaires, numérotée et signée »)
   - Technique sur support (ex. « Aérosol, acrylique, pochoir sur toile sur châssis »)
   - • Dimensions : 60 × 60 cm • Format : moyen format • Signature : recto • Certificat d'authenticité délivré par Art Éclat
6. À la place de « Visible : Galerie Art Génération Paris… » : **bloc d'état de disponibilité**
   - Disponible : « ● Disponible — expédiée sous 3 à 5 jours ouvrés après réception du virement » (délai depuis `settings`)
   - Réservée : « ● Réservée par un autre collectionneur jusqu'au 10/12. Être prévenu si elle se libère » (formulaire e-mail)
   - Vendue : « Vendue — Découvrir d'autres œuvres de [artiste] »
7. Lien « Plus d'informations sur cette œuvre » qui fait défiler jusqu'aux accordéons.
8. **Accordéons** (contenus générés depuis les données, éditables) :
   - « À propos de l'œuvre » — paragraphe descriptif.
   - « Caractéristiques & style » — liste : Artiste, Titre, Type, Style, Sujet, Technique, Support, Dimensions, Couleurs, Format, Signature ; puis liens « À découvrir aussi : street art · moyen format · [artiste] ».
   - « Authenticité & certificat » — œuvre originale/édition, certificat Art Éclat, numéro d'authenticité (= référence), certificat disponible dans l'espace client après paiement.
   - « À propos de [ARTISTE] » — biographie (table `artists`).
   - « Livraison, paiement & rétractation » — emballage spécifique, transport assuré, forfait, délais ; paiement par virement (lien vers la page explicative) ; 14 jours de rétractation.
9. Quantité : **masquée pour les pièces uniques** (toujours 1) ; pour les éditions, sélecteur limité au stock.
10. Bouton principal pleine largeur « AJOUTER AU PANIER ».
11. Bouton secondaire « ♡ Ajouter à ma sélection ».
12. **Bouton WhatsApp** (contour vert discret) « Une question sur cette œuvre ? » → `https://wa.me/[numéro]?text=` encodé : « Bonjour, je suis intéressé(e) par l'œuvre « [titre] » de [artiste] (réf. [référence]) : [URL] ».
13. **Mini-réassurance** (3 lignes avec icônes) : « Paiement par virement : gratuit et sans partage de vos données bancaires » · « Œuvre réservée à votre nom 7 jours après la commande » · « 14 jours pour changer d'avis ».

### 10.2 Sous la fiche
- « DU MÊME ARTISTE » (carrousel, si ≥ 2 œuvres disponibles).
- « VOUS AIMEREZ AUSSI » (même catalogue + même style + gamme de prix ±40 %).
- « LES ŒUVRES CONSULTÉES » (historique local, 4–8 cartes).
- Réassurance + pied de page.

### 10.3 Mobile
Galerie en carrousel plein largeur avec points ; informations en dessous ; **barre d'achat collante en bas** (prix + « AJOUTER AU PANIER ») qui apparaît quand le bouton principal sort de l'écran.

### 10.4 Données structurées
JSON-LD `Product` (+ `VisualArtwork` via `additionalType`) : name, image[], description, sku, brand (artiste), `offers` (price, priceCurrency EUR, availability InStock / SoldOut / LimitedAvailability pour réservée, `shippingDetails` 60 €, `hasMerchantReturnPolicy` 14 jours), `artform`, `artMedium`, `width`/`height`.

---

## 11. Autres pages publiques

### 11.1 Nos artistes (`/artistes`) — capture `18-page-artistes.jpg`
- H1 « LISTE DE NOS ARTISTES », phrase d'introduction.
- 4 grandes tuiles de disciplines (image + libellé + flèche) : Artistes peintres · Artistes photographes · Sculptures et supports originaux · Éditions d'art.
- Tri « Ordre défini / A → Z ».
- Grille de cartes artistes (portrait ou œuvre représentative, nom, nombre d'œuvres disponibles). Visuels : `ressources/images-site/page-artistes/`.

### 11.2 Page artiste (`/artistes/[slug]`)
Bannière (œuvre de l'artiste), nom, bouton « Suivre », biographie (repliable), puis grille de ses œuvres (même composant que les collections, avec filtres).

### 11.3 Favoris (`/favoris`)
Grille des œuvres mises de côté (localStorage pour les visiteurs, table `wishlists` une fois connecté, fusion à la connexion). Une œuvre vendue reste visible avec le badge « VENDU ».

### 11.4 Carte cadeau
Produit spécial (montants 50 / 100 / 200 / 500 €), payé par virement comme le reste ; code envoyé par e-mail après confirmation du paiement ; utilisable au checkout (champ « Code cadeau »).

### 11.5 Pages de contenu (éditables dans l'admin, éditeur riche)
- Qui sommes-nous
- **Comment acheter une œuvre** (parcours illustré en 5 étapes)
- **Paiement par virement : comment ça marche** (page clé de confiance, texte en annexe 24.2)
- Livraison et emballage
- Authenticité et certificats
- FAQ (accordéons par thème, recherche)
- Contact (formulaire + WhatsApp + e-mail + téléphone + horaires de réponse)
- Pages légales (section 14)

---

## 12. Parcours d'achat par virement (cœur du projet)

### 12.1 Principes
1. **Le virement est présenté comme un choix délibéré**, expliqué avant même le panier : sur la fiche œuvre, dans le panier, en haut du checkout, dans le pied de page.
2. **Rien n'est flou après la commande** : l'acheteur reçoit à l'écran, par e-mail et en PDF exactement les mêmes informations (titulaire, IBAN, BIC, montant, référence, date limite).
3. **L'œuvre est bloquée à son nom** dès la commande, avec une date limite visible.
4. **Chaque étape déclenche un e-mail** et se voit dans un suivi de commande.
5. **Zéro surprise de prix** : livraison 60 € affichée dès la fiche, total TTC final visible avant le bouton de commande.

### 12.2 Vue d'ensemble
```
Fiche œuvre → Panier (tiroir) → Page panier (facultative) → Checkout 1 page
                                   (coordonnées → livraison → paiement + récap)
        │
        ▼  bouton « COMMANDER AVEC OBLIGATION DE PAIEMENT »
Commande créée : statut EN ATTENTE DE VIREMENT, œuvre RÉSERVÉE N jours
  ├─ Page de confirmation = instructions de virement (+ QR, copier, PDF)
  ├─ E-mail 1 « Votre commande et nos coordonnées bancaires » (+ proforma PDF)
  └─ E-mail admin « Nouvelle commande »
        │
        ├─ J+2 sans paiement      → E-mail 2 « Rappel : votre œuvre vous attend »
        ├─ veille de l'échéance   → E-mail 3 « Dernier jour de réservation »
        ├─ échéance dépassée      → annulation auto, œuvre remise en vente, E-mail 4
        │
        └─ Virement reçu → admin « Confirmer la réception »
              → statut PAYÉE, œuvre VENDUE
              → E-mail 5 « Paiement reçu » + facture PDF + certificat (espace client)
              → EN PRÉPARATION → EXPÉDIÉE (n° de suivi, E-mail 6)
              → LIVRÉE (E-mail 7 + demande d'avis à J+7)
```

### 12.3 Panier
**Tiroir panier** (capture `17-tiroir-panier.jpg`) : titre « PANIER », liste des œuvres (vignette, artiste, titre, prix, quantité si édition, « Supprimer »), lien « Ajouter une note », puis bloc bas :
- Sous-total
- « Livraison assurée : 60 € »
- « **Paiement par virement bancaire** — votre œuvre est réservée à votre nom pendant 7 jours après la commande. »
- Bouton « PASSER LA COMMANDE · 510 € » + lien « Voir le panier ».

Règles :
- Le panier est stocké côté client (localStorage avec try/catch, fallback mémoire) et **revalidé côté serveur** à chaque ouverture : si une œuvre est devenue réservée ou vendue, afficher « Cette œuvre vient d'être réservée par un autre collectionneur » et la retirer du total.
- Une pièce unique : quantité fixée à 1. Édition : quantité ≤ stock.
- Le panier ne réserve rien ; seule la commande réserve.
- Panier vide : « Votre panier est vide » + lien vers les nouveautés.

### 12.4 Checkout (`/commande`) — une seule page en 3 blocs
Bandeau en haut : logo, « Paiement 100 % par virement bancaire — sans partage de vos données bancaires », lien « Comment ça marche ? » (ouvre une fenêtre avec le résumé de la page 24.2). Pas de menu de navigation (réduire les sorties), mais lien retour panier.

**Colonne gauche (formulaire)**
1. **Vos coordonnées** : e-mail (vérification de format + suggestion de correction des fautes courantes « gmial.com »), téléphone (format FR et international, utile pour le transporteur), prénom, nom. Lien « Déjà client ? Se connecter ». Pas de création de compte obligatoire.
2. **Livraison** : adresse (autocomplétion via l'API Adresse du gouvernement `api-adresse.data.gouv.fr` pour la France), complément, code postal, ville, pays (France par défaut ; tous les pays acceptés, avec message pour les pays hors UE : « Des droits et taxes d'importation peuvent être demandés à la livraison »). Case « Adresse de facturation identique » (cochée), sinon formulaire de facturation. Champ optionnel société / n° TVA (achats d'entreprise).
   Mode de livraison : une seule option affichée « Livraison sécurisée et assurée — 60 € — expédition sous [3 à 5] jours ouvrés après réception du paiement ».
3. **Paiement** : une seule option, présélectionnée, sous forme de carte :
   > **Virement bancaire (SEPA)**
   > Après validation, vous recevez nos coordonnées bancaires et une référence unique. L'œuvre est réservée à votre nom jusqu'au **[date calculée]**. Astuce : le virement instantané est gratuit et votre paiement nous parvient en quelques secondes.

   Si `show_card_unavailable` est activé : ligne grisée « Carte bancaire — bientôt disponible » (non cliquable). Désactivé par défaut (voir 2.5).
   Champ « Code carte cadeau » repliable.

**Colonne droite (récapitulatif collant)** : vignettes et titres, sous-total, livraison, **total TTC** en grand, mention TVA (selon le régime, section 14.4).

**Bas de formulaire**
- Case obligatoire non pré-cochée : « J'ai lu et j'accepte les [Conditions générales de vente] et je reconnais avoir été informé(e) de mon droit de rétractation. »
- Case facultative : « Recevoir la newsletter Art Éclat ».
- Bouton noir pleine largeur : **« COMMANDER AVEC OBLIGATION DE PAIEMENT »** (libellé imposé, voir 14.2).
- Sous le bouton : « Vous recevrez immédiatement nos coordonnées bancaires à l'écran et par e-mail. »

**Validation** : Zod côté client et serveur, erreurs sous chaque champ, focus sur le premier champ en erreur. Protection anti-robot invisible (Cloudflare Turnstile) et limitation de débit par IP.

### 12.5 Création de la commande (serveur, transactionnelle)
Fonction SQL `create_order(p_cart jsonb, p_customer jsonb, p_shipping jsonb, p_billing jsonb, p_meta jsonb) returns orders` appelée par une Server Action :
1. `SELECT … FOR UPDATE` sur chaque œuvre du panier ; vérifier `status = 'available'` et le stock (éditions).
2. Recalculer **tous les prix côté serveur** (jamais confiance au client), appliquer la carte cadeau, ajouter la livraison depuis `settings`.
3. Générer le numéro de commande `AE-26-00123` (séquence annuelle) et la **référence de virement** `AE2600123` (majuscules et chiffres uniquement, sans espace ni accent : certaines banques suppriment les caractères spéciaux du libellé).
4. Passer les pièces uniques en `reserved` (`reserved_until = now() + reservation_days`) et décrémenter le stock des éditions.
5. Insérer `orders`, `order_items` (copie figée : titre, artiste, prix, image, référence), `order_events` (« Commande créée »).
6. Enregistrer `gclid` / `utm_*` si présents (mesure Google Ads, section 20.4).
Si une œuvre n'est plus disponible : erreur claire, la commande n'est pas créée, le panier est mis à jour.
Ensuite (hors transaction) : génération du PDF proforma, envoi des e-mails client et admin, redirection vers la page de confirmation.

### 12.6 Page de confirmation = instructions de virement (`/commande/confirmation/[numero]?t=[jeton]`)
Accès protégé par un jeton signé (lien aussi présent dans l'e-mail) ou par la session du client. Structure :

1. **En-tête** : coche verte, « Merci [Prénom], votre commande AE-26-00123 est enregistrée. » ; « **Votre œuvre est réservée à votre nom jusqu'au mercredi 10 décembre 2026, 23 h 59.** »
2. **Suivi en 5 étapes** (frise horizontale) : Commande ✓ → Virement (étape en cours, surlignée) → Paiement reçu → Expédition → Livraison.
3. **Carte « Vos informations de virement »** (fond blanc, bordure, très lisible), une ligne par champ avec un bouton « Copier » :
   - **Bénéficiaire (titulaire du compte)** : `[À COMPLÉTER : raison sociale exacte, identique à celle connue de la banque]`
   - **IBAN** : `FR76 XXXX XXXX XXXX XXXX XXXX XXX` (affiché par groupes de 4, copié sans espaces)
   - **BIC** : `XXXXFRPPXXX`
   - **Banque** : `[À COMPLÉTER]`
   - **Montant exact** : **510,00 €**
   - **Référence à indiquer dans le motif** : **AE2600123** (encadrée, mise en valeur)

   Sous la carte : « Indiquez impérativement la référence **AE2600123** dans le libellé (motif) de votre virement : c'est elle qui nous permet d'associer votre paiement à votre commande. »
4. **QR code de virement** (norme européenne EPC069-12, « QR SEPA ») contenant bénéficiaire, IBAN, BIC, montant et référence : « Si votre application bancaire le permet, scannez ce code pour préremplir le virement. » (Prise en charge variable selon les banques françaises : toujours présenter le QR comme une aide, jamais comme la seule méthode.)
   Contenu : `BCD\n002\n1\nSCT\n{BIC}\n{Titulaire}\n{IBAN}\nEUR{montant avec point}\n\n\n{Référence}\n`
5. **Encadré « Vérification du bénéficiaire »** : « Depuis le 9 octobre 2025, votre banque vérifie que le nom du bénéficiaire correspond bien à l'IBAN avant chaque virement. Saisissez exactement « [Titulaire] » : votre banque doit confirmer la correspondance. Si elle vous signale une non-correspondance, n'envoyez pas le virement et contactez-nous. »
6. **Encadré « Conseil »** : « Choisissez le virement instantané : il est gratuit depuis janvier 2025 et votre paiement nous parvient en quelques secondes, ce qui accélère l'expédition. Un virement classique met en général 1 à 3 jours ouvrés. »
7. **Encadré anti-fraude** (icône bouclier) : « Nos coordonnées bancaires ne changent jamais. Nous ne vous demanderons jamais, par e-mail, SMS ou téléphone, de payer sur un autre compte. En cas de doute, vérifiez-les dans votre espace client ou appelez-nous au [téléphone]. »
8. Boutons : « Télécharger la facture proforma (PDF) » · « Imprimer » · « Suivre ma commande ».
9. **« Que se passe-t-il ensuite ? »** (liste numérotée) : nous recevons votre virement → vous recevez un e-mail de confirmation et votre facture → nous emballons votre œuvre → vous recevez le numéro de suivi → livraison avec signature.
10. **Aide** : bouton WhatsApp (« Une question sur votre commande AE-26-00123 ? »), e-mail, téléphone, horaires.
11. **Compte** (si invité) : « Créez votre espace en un clic pour suivre votre commande et retrouver votre certificat » → envoi d'un lien magique.
12. Récapitulatif de la commande (œuvres, adresses, totaux).

### 12.7 Suivi de commande sans compte (`/commande/suivi`)
Formulaire numéro de commande + e-mail → envoi d'un lien sécurisé vers la page de commande (pas d'affichage direct, pour éviter l'énumération).

### 12.8 Réception du paiement (admin)
Vue « Paiements en attente » (section 16.3) : référence, client, montant attendu, date de commande, temps restant de réservation (badge orange < 24 h). Action « Confirmer la réception » : fenêtre avec montant reçu (prérempli), date de réception, type (classique / instantané), note. Effets :
- montant reçu = attendu → statut `paid`, œuvres `sold`, facture définitive générée (numérotation séquentielle continue), certificat d'authenticité généré, E-mail 5 ;
- montant inférieur → statut `payment_partial`, e-mail au client avec le reste à payer (la réservation est prolongée de 3 jours) ;
- montant supérieur → statut `paid` + alerte « trop-perçu à rembourser ».
Import optionnel (phase 9) d'un relevé bancaire CSV : rapprochement automatique par référence + montant, proposé à la validation (jamais validé sans clic).

### 12.9 Expiration, relances et cas particuliers
Tâche planifiée toutes les heures (`/api/cron/reservations`, protégée par `CRON_SECRET`) :
- `pending_payment` depuis 48 h → E-mail 2 (une fois).
- `reserved_until` dans moins de 24 h → E-mail 3 (une fois).
- `reserved_until` dépassé → statut `cancelled` (motif `expired`), œuvres remises en `available`, E-mail 4 ; les personnes inscrites à l'alerte « Être prévenu si elle se libère » reçoivent un e-mail.
- Virement reçu après annulation : l'admin peut « Réactiver la commande » si l'œuvre est encore disponible ; sinon procédure de remboursement (statut `refunded`, e-mail).
- Le client peut annuler lui-même une commande non payée depuis son espace (« Annuler ma commande ») → libération immédiate.

### 12.10 Option future (ne pas développer au lancement)
Initiation de paiement via un prestataire agréé (virement instantané prérempli depuis la banque du client avec confirmation automatique). Prévoir une interface `PaymentProvider` pour l'ajouter sans refonte.

---

## 13. Confiance : tout ce qui rassure l'acheteur français

Un acheteur qui paie par virement ne bénéficie pas de l'opposition bancaire possible avec une carte ; il cherche donc des preuves que le vendeur est réel et sérieux. Chaque point ci-dessous est une exigence fonctionnelle.

### 13.1 Identité vérifiable
- Raison sociale, forme juridique, capital, **SIRET**, RCS, n° TVA intracommunautaire, adresse du siège, téléphone, e-mail : dans les mentions légales, le pied de page (version courte) et les CGV.
- Lien « Vérifier notre entreprise » vers sa fiche officielle sur `annuaire-entreprises.data.gouv.fr`.
- **Le titulaire du compte bancaire = exactement la raison sociale affichée partout** (sinon la vérification du bénéficiaire renverra « pas de correspondance » et l'acheteur abandonnera). Paramètre unique `company_legal_name` réutilisé dans tous les écrans, PDF et e-mails.
- Recommandation : IBAN français (FR76…). Un IBAN étranger pour un site français inquiète les acheteurs.

### 13.2 Preuves de sérieux
- Photos réelles des œuvres, dont une mise en situation, et dos/signature quand disponible.
- Certificat d'authenticité : exemple visible sur la page « Authenticité et certificats » (PDF d'exemple marqué « SPÉCIMEN »).
- Biographie de chaque artiste.
- Avis clients **réels uniquement** (module admin de saisie/modération ou intégration d'un service d'avis vérifiés), affichés seulement s'il en existe.
- Page « Qui sommes-nous » avec le partenariat avec la galerie Art Génération (si le partenaire l'autorise) : c'est un fort signal de crédibilité.

### 13.3 Transparence du processus
- La page « Paiement par virement : comment ça marche » (annexe 24.2) est liée depuis la fiche œuvre, le panier, le checkout, la confirmation, le pied de page.
- Date limite de réservation visible partout (confirmation, e-mails, espace client) avec compte à rebours dans l'espace client.
- Suivi de commande en 5 étapes, mis à jour à chaque changement de statut.
- Délais d'expédition affichés avant l'achat.

### 13.4 Joignabilité
- Bouton WhatsApp flottant (bas droite, bureau et mobile, masqué sur le checkout pour ne pas distraire, présent sur la confirmation), message prérempli selon la page.
- Téléphone et horaires de réponse.
- Engagement de réponse affiché : « Réponse sous 24 h ouvrées ».

### 13.5 Sécurité technique (prévention des fraudes au faux IBAN)
- HTTPS partout, en-têtes de sécurité (CSP, HSTS).
- **Domaine d'envoi des e-mails authentifié (SPF, DKIM, DMARC en `p=quarantine` puis `p=reject`)** : empêche des escrocs d'envoyer de faux e-mails « Art Éclat » avec un autre IBAN.
- L'IBAN n'est jamais modifiable sans double confirmation dans l'admin (re-saisie + e-mail d'alerte à l'adresse administrateur + journal d'audit).
- Les e-mails rappellent que l'IBAN ne change jamais et qu'il est consultable dans l'espace client.

### 13.6 Ce qu'il ne faut pas faire
- Pas de faux avis, faux compteurs (« 12 personnes regardent cette œuvre »), faux comptes à rebours ou fausse rareté.
- Pas d'affirmation trompeuse sur le virement (ne pas écrire « plus sûr que la carte »). Écrire ce qui est vrai : gratuit, sans communiquer de données de carte, traçable, avec les mêmes droits de rétractation et garanties légales.

---

## 14. Obligations légales françaises à intégrer

> Ces exigences sont celles connues au 3 décembre 2026. Les textes des CGV, mentions légales et politique de confidentialité doivent être **relus par un professionnel du droit** avant la mise en ligne ; le site fournit la structure et des modèles marqués « À FAIRE VALIDER ».

### 14.1 Informations à fournir avant la commande
- Caractéristiques essentielles de l'œuvre (fiche complète), **prix TTC en euros**, frais de livraison, délai de livraison ou d'expédition, identité et coordonnées du vendeur, existence et modalités du droit de rétractation (avec le formulaire type), garanties légales (conformité, vices cachés), médiateur de la consommation.
- **Moyens de paiement acceptés indiqués au plus tard au début du processus de commande** : mention « Paiement par virement bancaire uniquement » sur la fiche œuvre, dans le panier et en tête du checkout.
- Livraison : sans date convenue, livraison au plus tard 30 jours après la conclusion du contrat. Afficher le délai réel d'expédition.

### 14.2 Bouton de commande et « double clic »
- Avant validation, l'acheteur voit le **détail de sa commande et le prix total** et peut corriger (retour au panier, modification des adresses).
- Le bouton final porte la mention **« COMMANDER AVEC OBLIGATION DE PAIEMENT »**. Ne pas utiliser « Valider », « Continuer » ou « Réserver » : la Cour de justice de l'UE (2024) exige que le libellé du bouton seul indique sans ambiguïté que la commande oblige à payer.
- Confirmation de la commande sur support durable (e-mail + PDF) sans délai.

### 14.3 Droit de rétractation et « fonction de rétractation » en ligne
- Délai de **14 jours** à compter de la réception de l'œuvre, sans motif.
- **Depuis le 19 juin 2026** (ordonnance n° 2026-2 et décret n° 2026-3 du 5 janvier 2026), le site doit proposer une fonction de rétractation en ligne, gratuite, visible et accessible pendant tout le délai :
  - lien/bouton libellé **« Renoncer au contrat ici »**, présent dans le pied de page, l'espace client (sur chaque commande concernée) et les e-mails de confirmation et d'expédition ;
  - page `/renoncer-au-contrat` : le consommateur renseigne ou confirme **nom, prénom**, **la commande concernée** (numéro, prérempli si connecté ou depuis le lien e-mail), **l'adresse e-mail où recevoir l'accusé de réception** ; IBAN facultatif pour accélérer le remboursement (sinon demandé ensuite) ;
  - bouton de validation distinct libellé **« Confirmer la rétractation »** ;
  - **accusé de réception immédiat par e-mail** reprenant le contenu de la déclaration, la date et l'heure d'envoi ;
  - statut de commande `withdrawal_requested` + `order_events` + notification admin.
- Commande non encore payée : la rétractation vaut annulation et libère l'œuvre.
- Remboursement de toutes les sommes versées (y compris la livraison standard) **dans les 14 jours** suivant la décision de rétractation ; le vendeur peut différer jusqu'à récupération de l'œuvre ou preuve de son expédition. Remboursement par virement sur l'IBAN fourni. Les frais de retour sont à la charge du client **si les CGV l'indiquent** (paramètre `return_costs_paid_by`).
- Les œuvres du catalogue ne sont pas des biens « confectionnés selon les spécifications du consommateur » : le droit de rétractation s'applique. Seule exception envisageable : une commande sur mesure à un artiste (non prévue au lancement).

### 14.4 Prix, TVA et factures
- Tous les prix sont affichés **TTC**.
- Régime de TVA paramétrable (`settings.vat_regime`) : « TVA normale », « régime de la marge (objets d'art) », « franchise en base ». Selon le régime, la mention sur la facture change (ex. pas de TVA détaillée en régime de la marge, mention spécifique). **Le régime et les mentions exactes doivent être validés par l'expert-comptable** ; le code ne fait qu'appliquer le paramètre.
- Factures : numérotation **chronologique et continue sans trou** (séquence dédiée `invoice_seq`, générée uniquement à la confirmation du paiement). La proforma n'est pas une facture (titre « FACTURE PROFORMA — ne vaut pas facture »).
- Mentions de facture : identité complète du vendeur (raison sociale, adresse, SIRET, n° TVA), identité de l'acheteur, numéro et date, désignation précise de l'œuvre (artiste, titre, technique, dimensions, pièce unique ou n° d'exemplaire), prix, TVA ou mention du régime, date de paiement, mode de paiement « virement ».

### 14.5 Pages légales (routes `/legal/…`, gabarits fournis, à faire valider)
- **Mentions légales** (éditeur, directeur de publication, hébergeur avec adresse et téléphone, propriété intellectuelle et crédits des œuvres).
- **Conditions générales de vente** : objet, produits (œuvres originales, éditions), prix, commande, **paiement par virement et réservation** (durée, annulation automatique), livraison (forfait, délais, transfert des risques à la remise, vérification du colis à réception), rétractation (+ formulaire type en annexe + mention de la fonction en ligne), garanties légales, authenticité, responsabilité, données personnelles, **médiateur de la consommation** `[À COMPLÉTER : nom, site]`, droit applicable.
- **Politique de confidentialité** (RGPD) : responsable du traitement, finalités (commande, facturation, newsletter, mesure d'audience), bases légales, durées de conservation (pièces comptables 10 ans), destinataires (hébergeur, Supabase, Resend, transporteur), transferts hors UE, droits et contact, CNIL.
- **Politique cookies** + **bandeau de consentement** : boutons « Tout accepter » et « Tout refuser » de même niveau, « Personnaliser » ; aucun traceur publicitaire ou de mesure non exemptée avant consentement ; Google Consent Mode v2 relié au bandeau ; lien « Gérer mes cookies » permanent dans le pied de page.
- Formulaire type de rétractation téléchargeable (PDF).

### 14.6 Newsletter et e-mails marketing
Consentement explicite (case non pré-cochée), double opt-in recommandé, lien de désinscription dans chaque envoi, preuve du consentement (date, IP, source) dans `newsletter_subscribers`.

---

## 15. Espace client (`/compte`)

Connexion par **lien magique** (par défaut) ou mot de passe. Création automatique proposée après une commande en invité (le compte est rattaché aux commandes passées avec le même e-mail, après vérification de l'e-mail).

| Page | Contenu |
|---|---|
| Tableau de bord | Commandes en cours avec statut et **compte à rebours de réservation** pour celles en attente de virement ; raccourcis. |
| Mes commandes | Liste ; détail avec frise de suivi, **coordonnées bancaires et référence** (tant que non payée), boutons « Télécharger la proforma / la facture », « Annuler ma commande » (si non payée), « Renoncer au contrat ici » (pendant le délai), numéro de suivi transporteur. |
| Ma collection | Œuvres achetées (payées) avec **certificat d'authenticité PDF** téléchargeable ; possibilité d'ajouter une photo de l'œuvre installée (Storage, privé par défaut). |
| Mes favoris | Synchronisés avec `wishlists`. |
| Artistes suivis | Liste, désabonnement. |
| Mes informations | Nom, e-mail, téléphone, adresses enregistrées, préférences newsletter, suppression du compte (RGPD). |
| Coordonnées bancaires d'Art Éclat | Rappel permanent de l'IBAN officiel (anti-fraude, section 13.5). |

---

## 16. Back-office (`/admin`)

Accès réservé aux utilisateurs ayant `profiles.role = 'admin'` (vérifié côté serveur dans un `layout` + RLS). Interface sobre (fond blanc, tableau de données, recherche, filtres, pagination, actions groupées). Journal d'audit de chaque action sensible.

### 16.1 Tableau de bord
Chiffre d'affaires encaissé (jour / mois), **commandes en attente de virement** (nombre et montant), réservations qui expirent dans 24 h, commandes à expédier, dernières rétractations, œuvres ajoutées récemment.

### 16.2 Œuvres
- Liste avec vignette, artiste, titre, catalogue, prix, statut (disponible / réservée / vendue / masquée), filtres et recherche.
- Formulaire : titre, slug, artiste, catalogue, collections, type (pièce unique / édition + tirage + numéro), technique, support, dimensions (L × H × P en cm), format (auto), signature, couleurs, style, sujet, prix, prix barré, référence, description (éditeur riche), accordéons personnalisables, photos (glisser-déposer, réordonner, texte alternatif, photo de mise en situation marquée), SEO (titre, description), statut, date de mise en avant.
- Actions : dupliquer, masquer, marquer vendue (vente hors site), libérer une réservation.

### 16.3 Commandes et paiements
- Onglets : **En attente de virement** · Paiement partiel · Payées à préparer · Expédiées · Livrées · Annulées · Rétractations.
- Détail : client, adresses, œuvres, totaux, référence de virement, frise `order_events`, notes internes, documents (proforma, facture, certificat).
- Actions : **Confirmer la réception du virement** (12.8), prolonger la réservation (+N jours, e-mail au client), relancer, annuler (motif), passer en préparation, **expédier** (transporteur + numéro de suivi → e-mail), marquer livrée, traiter une rétractation (œuvre reçue → rembourser → statut `refunded`).
- Export CSV comptable (commandes payées par période).
- Import de relevé bancaire CSV avec rapprochement proposé (phase 9).

### 16.4 Artistes
Nom, slug, photo, biographie, discipline(s), liens, mise en avant, ordre.

### 16.5 Collections
Nom, slug, type (`kind`), image, sur-titre, titre, sous-titre, texte d'introduction SEO, règle automatique (prix max, format, tag) ou sélection manuelle ordonnée, visibilité dans les menus.

### 16.6 Contenu du site
- **Accueil** : sections (ordre, activation, contenu) — table `home_sections`.
- **Menus** (méga-menus et pied de page) — table `menus`.
- **Bandeau d'annonce** (messages).
- **Pages** de contenu et pages légales (éditeur riche, versionné).
- **FAQ**.
- **Avis clients** (saisie / modération de vrais avis, avec date et prénom + initiale).

### 16.7 Paramètres (`settings`, une seule ligne, modifications journalisées)
Identité de l'entreprise (raison sociale, forme, capital, SIRET, RCS, TVA, adresse, téléphone, e-mail, horaires), **coordonnées bancaires** (titulaire, IBAN, BIC, banque — avec double confirmation), durée de réservation (7 j), délais de relance (48 h ; veille d'échéance), frais de livraison (60 €) et règles par type d'œuvre (`shipping_rules`, vide par défaut = forfait unique), délai d'expédition affiché, régime de TVA et mentions, numéro WhatsApp et messages préremplis, médiateur, réseaux sociaux, option « carte bientôt disponible », option en-tête transparent, identifiants de mesure (GA4, Google Ads).

### 16.8 Utilisateurs et newsletter
Liste des clients (commandes, total dépensé), export des abonnés newsletter avec preuve de consentement.

---

## 17. Modèle de données Supabase

Migrations SQL versionnées dans `supabase/migrations/`. Extensions : `pgcrypto`, `unaccent`, `pg_trgm`, `pg_cron`. Toutes les tables ont `created_at`, `updated_at` (trigger). Montants en **centimes** (`integer`).

```sql
-- Types
create type artwork_status as enum ('draft','available','reserved','sold','hidden');
create type artwork_kind   as enum ('unique','edition');
create type category_kind  as enum ('catalogue','theme','format','prix','artiste','selection');
create type order_status   as enum ('pending_payment','payment_partial','paid','preparing','shipped','delivered','cancelled','withdrawal_requested','refunded');

create table profiles (               -- 1-1 avec auth.users
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'customer' check (role in ('customer','admin')),
  first_name text, last_name text, phone text
);

create table artists (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text unique not null,
  bio_html text, photo_path text, disciplines text[] default '{}',
  featured boolean default false, sort_order int default 0
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  kind category_kind not null, name text not null, slug text unique not null,
  eyebrow text, heading text, subheading text, intro_html text, image_path text,
  rule jsonb,                      -- ex. {"max_price_cents":30000} ou {"format":"grand"} ou {"tag":"street-art"}
  parent_id uuid references categories, sort_order int default 0, visible boolean default true,
  source_handle text               -- identifiant d'origine (artgeneration) pour l'import des images
);

create table artworks (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null, title text not null,
  artist_id uuid not null references artists,
  catalogue_id uuid not null references categories,
  kind artwork_kind not null default 'unique',
  edition_size int, edition_number text, stock int not null default 1,
  type_label text,                 -- « Tableau », « Édition d'art »…
  technique text, support text, signature text, colors text[], style text, subject text,
  width_cm numeric, height_cm numeric, depth_cm numeric,
  format text check (format in ('petit','moyen','grand','tres-grand')),
  orientation text check (orientation in ('portrait','paysage','carre')),
  price_cents int not null, compare_at_cents int,
  reference text, certificate_number text,
  summary_html text, description_html text, accordions jsonb,   -- [{title, html}]
  tags text[] default '{}',
  status artwork_status not null default 'available',
  reserved_until timestamptz, reserved_order_id uuid,
  published_at timestamptz default now(),
  seo_title text, seo_description text,
  source_url text unique,          -- clé d'idempotence de l'import
  search tsvector                  -- maintenu par trigger (unaccent, config 'french')
);
create index on artworks using gin(search);
create index on artworks(status, published_at desc);

create table artwork_images (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references artworks on delete cascade,
  path text not null, width int, height int, alt text,
  position int not null default 0, is_in_situ boolean default false
);

create table artwork_categories (
  artwork_id uuid references artworks on delete cascade,
  category_id uuid references categories on delete cascade,
  position int default 0,
  primary key (artwork_id, category_id)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  number text unique not null,             -- AE-26-00123
  payment_reference text unique not null,  -- AE2600123
  access_token text not null default encode(gen_random_bytes(24),'hex'),
  user_id uuid references auth.users,
  email text not null, phone text, first_name text, last_name text,
  shipping_address jsonb not null, billing_address jsonb not null, company jsonb,
  status order_status not null default 'pending_payment',
  subtotal_cents int not null, shipping_cents int not null, discount_cents int default 0, total_cents int not null,
  amount_received_cents int default 0,
  reserved_until timestamptz not null,
  paid_at timestamptz, shipped_at timestamptz, delivered_at timestamptz, cancelled_at timestamptz,
  cancel_reason text, carrier text, tracking_number text, tracking_url text,
  customer_note text, internal_note text,
  invoice_number text unique, proforma_path text, invoice_path text,
  reminder_48h_sent_at timestamptz, reminder_last_day_sent_at timestamptz,
  accepted_terms_at timestamptz not null, terms_version text not null,
  marketing jsonb                           -- gclid, utm_*, landing page
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  artwork_id uuid references artworks,
  quantity int not null default 1, unit_price_cents int not null,
  snapshot jsonb not null                   -- titre, artiste, image, référence, dimensions au moment de l'achat
);

create table order_events (
  id bigserial primary key, order_id uuid references orders on delete cascade,
  type text not null, message text, data jsonb, actor uuid, created_at timestamptz default now()
);

create table payments (                     -- réceptions de virement saisies par l'admin
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders, amount_cents int not null, received_on date not null,
  transfer_type text check (transfer_type in ('classique','instantane')), note text, created_by uuid
);

create table withdrawals (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders, first_name text, last_name text, email text,
  iban text, declaration text, ip inet, created_at timestamptz default now(), acknowledged_at timestamptz
);

create table wishlists (user_id uuid references auth.users, artwork_id uuid references artworks, primary key(user_id, artwork_id));
create table artist_follows (email text, user_id uuid, artist_id uuid references artists, primary key(email, artist_id));
create table availability_alerts (email text, artwork_id uuid references artworks, notified_at timestamptz, primary key(email, artwork_id));
create table gift_cards (code text primary key, initial_cents int, balance_cents int, order_id uuid, expires_at date);
create table newsletter_subscribers (email text primary key, consent_at timestamptz, source text, ip inet, confirmed_at timestamptz, unsubscribed_at timestamptz);
create table reviews (id uuid primary key default gen_random_uuid(), author text, rating int check (rating between 1 and 5), body text, order_id uuid, published boolean default false, reviewed_at date);
create table home_sections (id uuid primary key default gen_random_uuid(), type text, position int, enabled boolean default true, content jsonb);
create table menus (id uuid primary key default gen_random_uuid(), location text, position int, content jsonb);
create table pages (slug text primary key, title text, body_html text, seo jsonb, kind text check (kind in ('content','legal')), version int default 1, updated_by uuid);
create table faq (id uuid primary key default gen_random_uuid(), category text, question text, answer_html text, position int);
create table settings (id int primary key default 1 check (id = 1), data jsonb not null);  -- voir 16.7
create table audit_log (id bigserial primary key, actor uuid, action text, entity text, entity_id text, before jsonb, after jsonb, created_at timestamptz default now());
```

### 17.1 Fonctions SQL (RPC, `security definer`, contrôles internes)
- `create_order(...)` : section 12.5 (verrouillage `FOR UPDATE`, recalcul des prix, réservation, numéros).
- `confirm_payment(order_id, amount_cents, received_on, transfer_type, note)` : admin seulement ; statuts selon 12.8 ; numéro de facture via `invoice_seq`.
- `cancel_order(order_id, reason)` : libère les œuvres (pièces uniques → `available`, éditions → `stock + quantité`).
- `expire_reservations()` : appelée par le cron.
- `request_withdrawal(...)` : enregistre la déclaration, change le statut, retourne les données de l'accusé.
- Vues : `v_artworks_public` (champs publics + image principale + nom de l'artiste), `v_category_counts`.

### 17.2 Sécurité (RLS)
- Lecture publique : `artworks` (status in available/reserved/sold), `artwork_images`, `artists`, `categories` visibles, `pages`, `faq`, `reviews` publiés, `home_sections` actives, `menus`, et uniquement les clés publiques de `settings` via une vue `v_public_settings` (l'IBAN y figure : il doit être affiché aux acheteurs).
- `orders`, `order_items`, `order_events` : lecture par le propriétaire (`user_id = auth.uid()`) ; accès invité uniquement côté serveur via `access_token`.
- Écritures : uniquement via RPC ou routes serveur ; tables d'admin réservées à `role = 'admin'`.
- Storage : bucket public `artworks` (images d'œuvres), `site` (décor) ; bucket privé `documents` (PDF) servi par URL signée.

---

## 18. Import des catalogues et des images

### 18.1 Script `npm run import:catalogues` (`scripts/import-catalogues.ts`)
Exécuté en local avec `SUPABASE_SERVICE_ROLE_KEY`. Options : `--dry-run`, `--only "1 - Tableaux"`, `--skip-images`.
1. Parcourir `ressources/catalogues/*/*/fiche.json`.
2. Catalogue = nom du dossier parent sans le préfixe numérique, converti en slug selon le tableau 18.1.1 ci-dessous (slugs identiques au site source, pour retrouver les images de catégorie).
3. Artiste : upsert par nom normalisé (majuscules, sans accents, espaces réduits) ; slug = `slugify(nom)`.
4. Œuvre : upsert par `source_url` (= `fiche.url`) ; slug = `slugify(titre + "-" + artiste)` rendu unique ; titre : première lettre en majuscule (l'affichage passe en capitales en CSS) ; prix en centimes ; `status` = `available` si `disponible === "Oui"`, sinon `sold` ; `reference` et `certificate_number` = `fiche.reference`.
5. Extraction depuis `description_texte` (18.3) et tags (18.4).
6. Photos : envoi vers Storage `artworks/{slug}/photo-N.{ext}` (taille d'origine conservée ; les variantes sont servies par `next/image` ou les transformations Supabase), `width`/`height` depuis `fiche.photos`, `position` = N−1, `alt` = « [Titre] – [Artiste], [type], [dimensions] » (+ « vue en situation » pour photo-2). Ne pas renvoyer une photo déjà présente (même chemin et même taille).
7. Parallélisme limité (4 envois simultanés), reprise sur erreur (3 tentatives).
8. Rapport `docs/import-report.md` : œuvres créées / mises à jour / ignorées, photos envoyées, artistes créés, erreurs avec chemin.


#### 18.1.1 Correspondance dossiers → catalogues
| Dossier | `categories.slug` | Libellé |
|---|---|---|
| 1 - Tableaux | `tableaux-contemporains` | Tableaux |
| 2 - Editions d'art | `editions-art` | Éditions d'art |
| 3 - Dessins sur papier | `dessin-sur-papier` | Dessins (œuvres sur papier) |
| 4 - Sculptures et supports atypiques | `sculpture` | Sculptures et supports atypiques |
| 5 - Photographies | `photo` | Photographies |

### 18.2 Script `npm run import:images-site`
1. Envoyer `ressources/images-site/**` vers le bucket `site/` en conservant l'arborescence (sauf `00-logo-favicon/logo_*` qui est la marque du partenaire).
2. Pour chaque fichier de `categories/` : renseigner `categories.image_path` de la catégorie dont `source_handle` ou `slug` = nom du fichier ; créer les catégories de type `theme`/`format`/`prix`/`artiste`/`selection` listées dans `manifest.json` (champ `titre` + `lien`) **uniquement si elles contiennent au moins une œuvre importée** ou si elles sont utilisées dans un menu / une section d'accueil.
3. Générer les contenus initiaux de `home_sections` et `menus` (section 7.3 et 8) à partir de `manifest.json` (section, alt, lien) : chaque visuel garde son lien d'origine transposé (`/collections/x` → `/collections/x`, `/products/y` → `/oeuvres/<slug importé>` si connu, sinon lien vers la collection parente).

### 18.3 Expressions à extraire de `description_texte`
| Donnée | Règle |
|---|---|
| Type | `/Pièce unique/i` → `kind='unique'` ; `/(\d+)\s*exemplaires/i` → `kind='edition'`, `edition_size` ; `/n°\s*(\d+\s*\/\s*\d+)/i` → `edition_number` |
| Technique / support | 2e ligne non vide : séparer sur « sur » (dernière occurrence) : « AEROSOL, ACRYLIQUE, pochoir » / « TOILE SUR CHASSIS » ; normaliser la casse (« Aérosol, acrylique, pochoir » / « Toile sur châssis ») avec un petit dictionnaire d'accents (CHASSIS→châssis, AEROSOL→aérosol, PAPIER, BOIS, METAL→métal…) |
| Dimensions | `/Dimensions\s*:\s*([\d.,]+)\s*[×x]\s*([\d.,]+)(?:\s*[×x]\s*([\d.,]+))?\s*cm/i` → largeur, hauteur, profondeur (virgule → point) |
| Format | `/Format\s*:\s*([^\n▪•]+)/i` → `petit/moyen/grand/tres-grand` |
| Signature | `/Signature\s*:\s*([^\n▪•]+)/i` |
| Style, sujet, couleurs | Depuis le bloc « Caractéristiques & style » de `description_html` s'il existe (`Style : …`, `Sujet : …`, `Couleurs : …`) |
| Accordéons | Les blocs « À propos de l'œuvre », « Caractéristiques & style », « Authenticité & certificat », « À propos de [ARTISTE] » s'ils sont présents dans `description_html` → `accordions` ; remplacer « Art Génération » par « Art Éclat » **uniquement** dans les phrases sur le certificat et la livraison ; supprimer toute mention de galerie physique, de retrait en galerie, de « 90 jours pour changer » et de « bourse des échanges » |

Orientation : `largeur/hauteur > 1.1` → paysage, `< 0.9` → portrait, sinon carré.

### 18.4 Correspondance des tags
- `format-petit|format-moyen|format-grand|format-tres-grand` → `format` + collection de format.
- Tags de style connus (`street-art`, `pop-art`, `abstrait`, `art-brut`, `figuratif`, `portrait`, `couleurs-vives`…) → collections `theme` existantes.
- Tous les tags sont conservés dans `tags` pour la recherche.
- Collections `prix` : calculées par règle (`rule.max_price_cents`), pas par tag.

### 18.5 Volume attendu
Lot initial : 750 œuvres (150 par catalogue), environ 2 200 photos. Le script doit tourner en moins de 30 minutes et pouvoir être relancé sans doublon quand de nouveaux lots sont ajoutés.

---

## 19. E-mails transactionnels

Gabarits React Email, sobres (fond blanc, logo, typographies du site, bouton noir), version texte incluse, envoyés depuis le domaine authentifié (13.5). Chaque e-mail a un pied avec coordonnées, lien « Renoncer au contrat ici » quand pertinent et rappel « Nos coordonnées bancaires ne changent jamais ».

| # | Déclencheur | Objet | Contenu essentiel |
|---|---|---|---|
| 1 | Commande créée | « Votre commande AE-26-00123 — nos coordonnées pour le virement » | Remerciement, œuvre(s) avec photo, **date limite de réservation**, tableau de virement (titulaire, IBAN, BIC, montant, **référence**), QR SEPA en image, conseil virement instantané, vérification du bénéficiaire, anti-fraude, proforma PDF en pièce jointe, lien vers la page de commande, prochaines étapes, aide WhatsApp |
| 2 | 48 h sans paiement | « Votre œuvre vous attend — rappel pour votre virement » | Rappel bienveillant, même tableau de virement, date limite, « Déjà payé ? Ignorez ce message, nous confirmons dès réception » |
| 3 | Veille de l'échéance | « Dernier jour de réservation pour [Titre] » | Idem + bouton « Besoin de quelques jours de plus ? Répondez à cet e-mail » |
| 4 | Expiration | « Votre réservation a expiré » | Commande annulée, aucune somme due, lien vers l'œuvre si encore disponible, sinon suggestions |
| 5 | Paiement confirmé | « Paiement reçu — votre œuvre est à vous » | Montant reçu, facture PDF jointe, certificat disponible dans l'espace client, délai d'expédition |
| 6 | Expédition | « Votre œuvre est en route » | Transporteur, numéro et lien de suivi, conseils de réception (vérifier le colis, émettre des réserves auprès du transporteur si dommage), lien « Renoncer au contrat ici » |
| 7 | Livraison (+ J+7) | « Votre œuvre est bien arrivée ? » | Demande d'avis (lien vers formulaire d'avis réel), photo de l'œuvre installée |
| 8 | Paiement partiel | « Il manque [X] € pour finaliser votre commande » | Reste à payer, réservation prolongée de 3 jours |
| 9 | Annulation (client ou admin) | « Votre commande AE-26-00123 est annulée » | Motif, rien à payer ; si déjà payé : modalités de remboursement |
| 10 | Rétractation | « Accusé de réception de votre rétractation » | Contenu de la déclaration, **date et heure** d'envoi, prochaines étapes (retour de l'œuvre, remboursement sous 14 jours) |
| 11 | Remboursement effectué | « Votre remboursement a été effectué » | Montant, date, IBAN masqué |
| 12 | Œuvre de nouveau disponible | « [Titre] est de nouveau disponible » | Pour les inscrits à l'alerte |
| 13 | Nouvel arrivage d'un artiste suivi | « Nouvelle œuvre de [Artiste] » | 1 à 4 œuvres, regroupées une fois par jour maximum |
| A1 | Nouvelle commande (admin) | « [Nouvelle commande] AE-26-00123 — 510 € en attente de virement » | Récapitulatif + lien admin |
| A2 | Rétractation (admin) | « [Rétractation] AE-26-00123 » | Déclaration + lien admin |
| A3 | Modification de l'IBAN (admin) | « [Sécurité] Les coordonnées bancaires ont été modifiées » | Avant/après masqués, auteur, date, IP |

---

## 20. SEO, performance, accessibilité, mesure d'audience

### 20.1 SEO
- URLs françaises lisibles : `/collections/tableaux-abstraits`, `/oeuvres/masque-a-gaz-miss-fuck`, `/artistes/miss-fuck`.
- Titres et méta-descriptions par page (modèles : « [Titre] – [Artiste] | Tableau [style] [L × H cm] | Art Éclat »), balise canonique, Open Graph et Twitter Card (image = photo principale).
- JSON-LD : `Organization`, `WebSite` + `SearchAction`, `BreadcrumbList`, `Product` (10.4), `FAQPage` (FAQ), `Person` (artistes).
- `sitemap.xml` (œuvres disponibles et réservées, collections, artistes, pages) et `robots.txt` ; `noindex` sur panier, checkout, compte, admin, recherche et combinaisons de filtres.
- Textes d'introduction de collection éditables (repris de la référence au départ, à réécrire progressivement pour éviter le contenu dupliqué).
- Œuvre vendue : la page reste en ligne (badge VENDU, suggestions), `availability: SoldOut`.

### 20.2 Performance (objectifs mesurés sur mobile, Lighthouse)
Performance ≥ 90, LCP < 2,5 s, CLS < 0,1. Moyens : Server Components, `next/image` (AVIF/WebP, `sizes` précis, `priority` sur l'image hero et l'image principale de la fiche), polices auto-hébergées via `next/font` avec `display: swap`, chargement différé des carrousels hors écran, cache ISR (revalidation à la modification d'une œuvre via `revalidateTag`), pagination côté serveur.

### 20.3 Accessibilité (base RGAA / WCAG 2.2 AA)
Contrastes AA, focus visible, ordre de tabulation logique, menus et tiroirs utilisables au clavier (flèches dans le méga-menu, Échap, piégeage du focus), textes alternatifs des œuvres, libellés de formulaires, messages d'erreur liés (`aria-describedby`), annonces `aria-live` (panier, copie), `lang="fr"`, mouvement réduit respecté, cibles tactiles ≥ 44 px.

### 20.4 Mesure d'audience et Google Ads
- Bandeau de consentement + Google Consent Mode v2 (rien avant consentement).
- Événements GA4 : `view_item_list`, `view_item`, `add_to_wishlist`, `add_to_cart`, `begin_checkout`, `place_order` (à la confirmation, avec la valeur), et **`purchase` envoyé côté serveur** (Measurement Protocol) au moment où l'admin confirme le paiement, avec le même identifiant de transaction.
- Google Ads : capter `gclid` / `gbraid` / `wbraid` à l'arrivée (cookie first-party, si consentement) et les enregistrer dans `orders.marketing`. Conversion principale = **paiement confirmé** (import de conversions hors ligne : export CSV ou API depuis l'admin, avec gclid, date de paiement, valeur) ; conversion secondaire = commande passée.

---

## 21. Plan de réalisation par phases

Chaque phase se termine par : lint + typecheck + tests verts, mise à jour du README si besoin, commit `phase-N`.

### Phase 0 — Audit et initialisation
- Si un projet existe : inventaire (pages, tables, composants) comparé à cette spec → `docs/AUDIT.md` (conforme / à corriger / manquant).
- Sinon : création Next.js + TypeScript strict + Tailwind + ESLint/Prettier + Vitest + Playwright.
**Acceptation** : `npm run dev` affiche une page ; `docs/AUDIT.md` ou squelette créé ; `.env.example` complet.

### Phase 1 — Fondations
Jetons de design (5), polices, composants `ui/` de base, client Supabase (serveur/navigateur), migrations de la section 17 + RLS + RPC, `settings` initialisé avec des valeurs « DÉMO », buckets Storage.
**Acceptation** : migrations appliquées sans erreur sur un projet vierge ; tests SQL : un visiteur anonyme ne lit ni `orders` ni les clés privées de `settings` ; page `/styleguide` (non indexée) montrant boutons, champs, badges, accordéon, carte œuvre factice.

### Phase 2 — Import des données
Scripts 18.1 et 18.2, catégories, artistes, œuvres, photos, images de décor, contenus initiaux de l'accueil et des menus.
**Acceptation** : 750 œuvres importées (± œuvres sans photo signalées dans le rapport) ; relancer l'import ne crée aucun doublon ; chaque œuvre a dimensions, format et type renseignés ou listés dans le rapport ; les 5 catalogues ont leur image.

### Phase 3 — Structure globale et animations de base
Bandeau d'annonce, en-tête, méga-menus (7.3), menu mobile, recherche, pied de page, `<Reveal>`, transitions de page, tiroir générique, bouton WhatsApp flottant, bandeau cookies.
**Acceptation** : navigation complète au clavier ; méga-menu fidèle à `02-mega-menu-tableaux.jpg` ; animations 6.1, 6.2, 6.5, 6.8, 6.9, 6.10 conformes ; mouvement réduit respecté.

### Phase 4 — Collections
Page collection complète (9.2–9.4), filtres, tri, densité de grille, pagination, compteurs, URLs partageables.
**Acceptation** : comparée à `11-…` / `12-…` / `13-…` ; filtrer « Grand format » + prix 500–1 500 € renvoie les bonnes œuvres (test) ; les œuvres vendues n'apparaissent qu'en désactivant « En stock uniquement ».

### Phase 5 — Fiche œuvre
Galerie + visionneuse, informations, état de disponibilité, accordéons, boutons, WhatsApp, réassurance, recommandations, barre d'achat mobile, JSON-LD.
**Acceptation** : comparée à `14-…` / `15-…` / `16-…` ; une œuvre réservée affiche le bloc « Réservée jusqu'au… » et le bouton d'achat désactivé ; validation JSON-LD sans erreur.

### Phase 6 — Accueil
Toutes les sections de la section 8, pilotées par `home_sections`.
**Acceptation** : ordre et rendu fidèles aux captures 01, 03 à 09 ; désactiver une section dans la base la masque ; carrousel hero : lecture auto 4 s, pause au survol, glissement mobile.

### Phase 7 — Panier, checkout et confirmation
Tiroir et page panier, checkout 1 page, `create_order`, page d'instructions de virement (avec copier, QR EPC, PDF proforma), e-mails 1 et A1.
**Acceptation** : parcours complet testé (22) ; deux commandes simultanées sur la même pièce unique → une seule réussit ; le bouton porte exactement « COMMANDER AVEC OBLIGATION DE PAIEMENT » ; le QR décodé contient l'IBAN, le montant et la référence ; l'e-mail et le PDF contiennent exactement les mêmes informations que l'écran.

### Phase 8 — Vie de la commande
Admin « Paiements en attente » et confirmation, `expire_reservations` + relances (cron), e-mails 2 à 13, espace client, suivi sans compte, annulation client, **fonction de rétractation** complète, facture et certificat PDF.
**Acceptation** : en avançant l'horloge de test, relance à 48 h puis à la veille, puis annulation et remise en vente ; confirmation de paiement → facture numérotée sans trou, certificat disponible ; rétractation → accusé de réception horodaté.

### Phase 9 — Back-office complet
Sections 16.1 à 16.8, journal d'audit, double confirmation de l'IBAN, import de relevé CSV avec rapprochement proposé, export comptable.
**Acceptation** : un non-admin reçoit 404 sur `/admin/*` et ne peut appeler aucune RPC d'admin ; modifier l'IBAN envoie l'e-mail A3 et écrit dans `audit_log`.

### Phase 10 — Contenus, légal, SEO, mesure
Pages de contenu (annexes 24), pages légales (gabarits), FAQ, newsletter (double opt-in), sitemap, robots, métadonnées, JSON-LD, GA4/Ads avec consentement.
**Acceptation** : aucun traceur chargé avant consentement (vérifié dans l'onglet réseau) ; « Tout refuser » aussi visible que « Tout accepter » ; liens « Renoncer au contrat ici » présents dans le pied de page, l'espace client et les e-mails 1, 5, 6.

### Phase 11 — Finitions et livraison
Responsive (360 / 768 / 1024 / 1366 / 1920 px), Lighthouse mobile ≥ 90 sur accueil, collection, fiche ; audit d'accessibilité (axe) sans erreur critique ; tests e2e complets ; README d'installation et de déploiement Vercel + Supabase ; `docs/DECISIONS.md` à jour ; liste des `[À COMPLÉTER]` restants.
**Acceptation** : section 22 entièrement verte ; captures d'écran Art Éclat des mêmes vues que `docs/references/captures/` produites dans `docs/livraison/` pour comparaison.

---

## 22. Tests de recette (Playwright, sauf mention)

1. Visiteur : accueil → méga-menu Tableaux → Grand format → filtre prix → fiche → ajout au panier → tiroir affiche l'œuvre et 60 € de livraison.
2. Checkout invité complet → page de confirmation avec IBAN, BIC, titulaire, montant, référence ; boutons « Copier » fonctionnels ; PDF téléchargeable ; e-mail 1 reçu (boîte de test Resend ou serveur SMTP de test).
3. L'œuvre commandée apparaît « RÉSERVÉE » pour un autre visiteur, bouton d'achat désactivé, alerte « Être prévenu » fonctionnelle.
4. Concurrence (test d'intégration SQL) : 10 appels parallèles de `create_order` sur la même pièce unique → 1 succès, 9 erreurs « plus disponible ».
5. Prix manipulé côté client (modification du localStorage) → la commande est créée au bon prix serveur.
6. Expiration : horloge avancée de 8 jours → commande annulée, œuvre disponible, e-mails 2, 3, 4 envoyés une seule fois chacun.
7. Admin confirme un paiement complet → statut payé, facture n° N, puis une 2e commande → facture n° N+1 ; paiement partiel → statut partiel + e-mail 8.
8. Expédition saisie → e-mail 6 avec lien de suivi ; espace client affiche la frise à jour.
9. Rétractation depuis le lien du pied de page (non connecté) : saisie nom, prénom, numéro de commande, e-mail → « Confirmer la rétractation » → accusé avec date et heure ; statut mis à jour côté admin.
10. Accessibilité : parcours 1 et 2 entièrement au clavier ; axe sans violation critique.
11. Sécurité : anonyme ne lit pas `orders` via l'API Supabase ; client A ne lit pas la commande du client B ; lien de confirmation sans jeton valide → 404.
12. Mobile (iPhone 13, Pixel 7) : barre d'achat collante, tiroirs, menu, checkout utilisables.

---

## 23. Informations à fournir par le propriétaire du site

| Information | Où elle est utilisée |
|---|---|
| Logo Art Éclat (SVG) et favicon | En-tête, e-mails, PDF |
| Nom de domaine | URLs, e-mails, SEO |
| Raison sociale **exacte** (identique au titulaire du compte bancaire), forme juridique, capital, SIRET, RCS, n° TVA, adresse du siège | Mentions légales, CGV, factures, page de confirmation |
| Directeur de la publication, hébergeur | Mentions légales |
| IBAN, BIC, nom de la banque (IBAN français recommandé) | Instructions de virement, e-mails, PDF |
| Téléphone, e-mail de contact, horaires de réponse | Partout |
| Numéro WhatsApp Business | Boutons WhatsApp |
| Médiateur de la consommation (nom, site) | CGV, pied de page |
| Régime de TVA (validé par l'expert-comptable) | Factures, mentions de prix |
| Délai d'expédition, transporteurs, assurance | Fiche œuvre, CGV, e-mails |
| Politique de frais de retour en cas de rétractation | CGV, page rétractation |
| Durée de réservation (7 jours proposés) | Paramètres |
| Accord écrit du partenaire Art Génération sur l'usage des photos et textes (et sur la mention du partenariat) | Contenus |
| Comptes Resend, Supabase, Vercel, GA4, Google Ads | Configuration |

---

## 24. Annexes : textes prêts à l'emploi

Tous les textes sont modifiables dans l'admin. Les faits non connus restent en `[À COMPLÉTER]` : ne rien inventer (ancienneté, nombre de clients, récompenses…).

### 24.1 Bloc « Qui sommes-nous » (accueil)
**ART ÉCLAT, GALERIE D'ART CONTEMPORAIN EN LIGNE**

Art Éclat est née d'une conviction simple : l'art contemporain doit être accessible à tous, où que l'on vive. Nous sélectionnons des œuvres originales et des éditions limitées d'artistes reconnus comme de talents à découvrir : peinture, street art, pop art, photographie, dessin et sculpture.

En partenariat avec la galerie Art Génération, présente à Paris et à Lyon, nous proposons une collection riche, pour tous les budgets, des éditions d'art aux pièces uniques de grand format. *(Phrase à conserver uniquement si le partenaire l'autorise.)*

Chaque œuvre est accompagnée de son certificat d'authenticité, soigneusement emballée et expédiée avec une assurance transport. Et parce qu'acheter une œuvre doit rester un plaisir serein, le paiement se fait par simple virement bancaire, sans jamais communiquer vos données de carte.

### 24.2 Page « Paiement par virement : comment ça marche »
**Titre H1 :** PAYER VOTRE ŒUVRE PAR VIREMENT BANCAIRE
**Chapô :** Simple, gratuit et sans partage de vos données bancaires. Voici exactement comment cela se passe.

**1. Vous commandez, l'œuvre est réservée à votre nom**
Dès la validation de votre commande, l'œuvre est retirée de la vente et réservée pour vous pendant [7] jours. Personne d'autre ne peut l'acheter pendant ce délai.

**2. Vous recevez nos coordonnées bancaires**
Elles s'affichent immédiatement à l'écran et vous sont envoyées par e-mail, avec une facture proforma : bénéficiaire, IBAN, BIC, montant exact et une référence unique à indiquer dans le motif du virement.

**3. Vous faites le virement depuis votre banque**
Depuis votre application ou votre espace bancaire, ajoutez le bénéficiaire « [Raison sociale] ». Votre banque vérifie automatiquement que ce nom correspond bien à l'IBAN : vous devez voir une confirmation de correspondance. Indiquez la référence de commande dans le motif.
*Astuce : choisissez le virement instantané. Il est gratuit depuis janvier 2025 et votre paiement nous parvient en quelques secondes.*

**4. Nous confirmons la réception et préparons votre œuvre**
Vous recevez un e-mail dès que votre paiement est enregistré, avec votre facture. L'œuvre est emballée avec soin et expédiée sous [3 à 5] jours ouvrés, assurée pendant le transport.

**5. Vous recevez votre œuvre**
Vous suivez la livraison avec le numéro de suivi. Votre certificat d'authenticité vous attend dans votre espace client.

**Pourquoi le virement ?**
- Aucune donnée de carte bancaire à saisir sur Internet.
- Aucun frais pour vous : le virement (classique ou instantané) est gratuit depuis votre banque en ligne.
- Votre paiement va directement sur le compte de [Raison sociale], sans intermédiaire.

**Vos droits restent les mêmes**
Vous disposez de 14 jours après réception pour changer d'avis, directement en ligne via le lien « Renoncer au contrat ici ». Vous êtes alors remboursé par virement, frais de livraison inclus, dans les 14 jours. Les garanties légales de conformité et contre les vices cachés s'appliquent.

**Votre sécurité**
- Nos coordonnées bancaires ne changent jamais. Elles sont toujours consultables dans votre espace client.
- Nous ne vous demanderons jamais par e-mail, SMS ou téléphone de payer sur un autre compte.
- Vous pouvez vérifier notre entreprise sur l'annuaire officiel des entreprises : SIRET [À COMPLÉTER] (lien).
- Une question ? Écrivez-nous sur WhatsApp ou appelez le [téléphone].

**Et si je ne fais pas le virement ?**
Rien n'est prélevé. Nous vous envoyons un rappel, puis la réservation expire automatiquement après [7] jours et l'œuvre est remise en vente. Vous pouvez aussi annuler vous-même depuis votre espace client.

### 24.3 FAQ (réponses de base)
- **Comment fonctionne le paiement par virement ?** Après votre commande, vous recevez nos coordonnées bancaires et une référence unique. Vous faites le virement depuis votre banque ; dès réception, nous confirmons par e-mail et expédions votre œuvre. [Lien vers la page 24.2]
- **Combien de temps l'œuvre m'est-elle réservée ?** [7] jours à compter de la commande. La date limite exacte figure sur votre page de commande et dans nos e-mails.
- **Combien de temps met un virement ?** Quelques secondes pour un virement instantané, en général 1 à 3 jours ouvrés pour un virement classique.
- **J'ai oublié d'indiquer la référence dans le motif.** Pas d'inquiétude : envoyez-nous votre numéro de commande par e-mail ou WhatsApp et nous rapprochons le paiement manuellement.
- **Ma banque indique que le nom ne correspond pas à l'IBAN.** N'envoyez pas le virement et contactez-nous immédiatement. Le bénéficiaire exact est « [Raison sociale] ».
- **Quels sont les frais et délais de livraison ?** Forfait de [60] € par commande, quel que soit le nombre d'œuvres. Expédition sous [3 à 5] jours ouvrés après réception du paiement, livraison assurée.
- **Livrez-vous hors de France ?** Oui, partout dans le monde au même forfait. Hors Union européenne, des droits et taxes d'importation peuvent être demandés à la livraison par les douanes du pays de destination.
- **Les œuvres sont-elles authentiques ?** Oui. Chaque œuvre est accompagnée d'un certificat d'authenticité numéroté, également disponible dans votre espace client.
- **Puis-je changer d'avis ?** Oui, vous disposez de 14 jours après réception. Utilisez le lien « Renoncer au contrat ici » en bas de chaque page ou dans votre espace client.
- **Que faire si le colis est abîmé à la livraison ?** Ouvrez le colis en présence du livreur si possible, notez des réserves précises sur le bon de livraison et prévenez-nous sous 48 h avec des photos.
- **Puis-je voir l'œuvre avant d'acheter ?** [À COMPLÉTER selon l'accord avec le partenaire.] Nous pouvons vous envoyer des photos ou une vidéo supplémentaires sur WhatsApp.
- **Proposez-vous des cartes cadeaux ?** Oui, de 50 à 500 €, payables par virement et valables [12] mois.

### 24.4 E-mail 1 — texte complet
> **Objet :** Votre commande AE-26-00123 — nos coordonnées pour le virement
>
> Bonjour [Prénom],
>
> Merci pour votre commande. **[Titre de l'œuvre] de [Artiste]** est désormais réservée à votre nom jusqu'au **[mercredi 10 décembre 2026 à 23 h 59]**.
>
> Pour finaliser votre achat, effectuez un virement avec les informations suivantes :
>
> | | |
> |---|---|
> | Bénéficiaire | [Raison sociale] |
> | IBAN | FR76 XXXX XXXX XXXX XXXX XXXX XXX |
> | BIC | XXXXFRPPXXX |
> | Montant | 510,00 € |
> | Référence (motif) | **AE2600123** |
>
> Votre banque vérifiera que le nom du bénéficiaire correspond à l'IBAN : saisissez exactement « [Raison sociale] ».
> Astuce : le virement instantané est gratuit et nous parvient en quelques secondes.
>
> **Et ensuite ?** Dès réception de votre virement, nous vous envoyons votre facture et préparons votre œuvre pour une expédition sous [3 à 5] jours ouvrés.
>
> [Bouton : Voir ma commande]
>
> 🔒 Nos coordonnées bancaires ne changent jamais. Nous ne vous demanderons jamais de payer sur un autre compte. En cas de doute, appelez-nous au [téléphone].
>
> Une question ? Répondez simplement à cet e-mail ou écrivez-nous sur WhatsApp.
>
> L'équipe Art Éclat
>
> *Vous disposez d'un droit de rétractation de 14 jours à compter de la réception : [Renoncer au contrat ici]. Facture proforma jointe.*

### 24.5 Mise en page des PDF
- **Proforma** : en-tête logo + identité vendeur ; « FACTURE PROFORMA — NE VAUT PAS FACTURE » ; n° de commande, date, date limite de réservation ; client ; tableau des œuvres (photo vignette, artiste, titre, technique, dimensions, prix) ; sous-total, livraison, total TTC, mention TVA selon régime ; **encadré coordonnées de virement + référence + QR SEPA** ; conditions (réservation, rétractation 14 jours) ; pied avec mentions légales.
- **Facture** : idem sans encadré de paiement, avec n° de facture séquentiel, date de paiement, « Payée par virement le [date] ».
- **Certificat d'authenticité** (A4 paysage, sobre) : « CERTIFICAT D'AUTHENTICITÉ » ; photo de l'œuvre ; artiste, titre, année si connue, technique, support, dimensions, pièce unique ou n° d'exemplaire / tirage ; numéro d'authenticité ; « Délivré par [Raison sociale] le [date] au nom de [Client] » ; QR code vers une page de vérification publique `/certificat/[numéro]` (affiche l'œuvre et le statut « Certificat valide », sans données personnelles).

### 24.6 Messages courts (micro-copie)
- Bandeau panier : « Paiement par virement bancaire — votre œuvre est réservée à votre nom pendant 7 jours après la commande. »
- Fiche œuvre, disponible : « Disponible — expédiée sous 3 à 5 jours ouvrés après réception du virement. »
- Fiche œuvre, réservée : « Réservée par un autre collectionneur jusqu'au [date]. Être prévenu si elle se libère. »
- Panier, œuvre devenue indisponible : « Cette œuvre vient d'être réservée par un autre collectionneur. Elle a été retirée de votre panier. »
- Erreur de commande concurrente : « Désolé, cette œuvre vient d'être réservée quelques secondes avant vous. Découvrez d'autres œuvres de [Artiste]. »
- Copie : « IBAN copié » / « Référence copiée » / « Montant copié ».

---

*Fin du cahier des charges. Toute ambiguïté : choisir l'option la plus simple et la plus rassurante pour l'acheteur, puis la consigner dans `docs/DECISIONS.md`.*
