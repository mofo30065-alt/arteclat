# Logo Art Éclat — fichiers

Piste retenue : C, « l'éclat du cadre ». Les textes sont vectorisés : aucune police n'est nécessaire pour afficher les SVG.

## Fichiers
- `svg/logo-horizontal-noir.svg` : logo principal sur fond clair (en-tête du site, e-mails, PDF).
- `svg/logo-horizontal-blanc.svg` : logo principal sur fond sombre.
- `svg/logo-horizontal-monochrome-noir.svg` / `-blanc.svg` : une seule couleur (tampon, gravure, fax).
- `svg/logo-vertical-noir.svg` / `-blanc.svg` : version empilée (carré, réseaux sociaux, certificat).
- `svg/symbole-noir.svg` / `-blanc.svg` : symbole seul.
- `svg/favicon.svg`, `favicon.ico` (16, 32, 48 px), `png/favicon-*.png`, `png/apple-touch-icon-180.png` : icônes du site (version renforcée, lisible en très petit).
- `png/avatar-reseaux-sociaux-1080.png` : photo de profil Instagram, Facebook, WhatsApp Business.
- `png/*-2000.png` : versions bitmap haute définition.

## Couleurs
Noir galerie #1C1C1C · Gris mur #EFEFEF · Or éclat #B8892E (sur fond clair) · Or clair #D9B45A (sur fond noir).

## Typographie
Instrument Sans : « ART » en 600, « ÉCLAT » en 400, interlettrage 0,06 em.

## Pour Claude Code
Copier ce dossier dans `public/brand/` du projet, puis :
- en-tête : `public/brand/svg/logo-horizontal-noir.svg`, hauteur 44 px sur ordinateur, 36 px sur mobile ;
- `app/favicon.ico` = `favicon.ico`, `app/icon.svg` = `svg/favicon.svg`, `app/apple-icon.png` = `png/apple-touch-icon-180.png` ;
- e-mails et PDF : `png/logo-horizontal-noir-2000.png` affiché à 180 px de large.
Zone de protection : laisser autour du logo un espace vide au moins égal à la hauteur de la lettre « A ».
