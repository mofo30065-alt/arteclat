# Décisions Art Éclat

Décisions prises en dehors du cahier des charges (`docs/SPEC-ART-ECLAT.md`) ou qui le modifient. Chaque entrée : date, décision, raison.

## 2026-12-04 — Périmètre du compte admin (décisions du propriétaire)

### D1. Mesure des visites ajoutée à l'admin
Le cahier des charges ne prévoit que GA4 (soumis au consentement cookies). Ajout d'une **mesure d'audience interne, sans cookie** :
- table `page_views` : chemin, domaine référent, `utm_*`, type d'appareil, pays (en-tête de l'hébergeur), empreinte visiteur = `sha256(sel du jour + IP + user-agent)` ; **ni IP ni cookie stockés**, le sel est renouvelé chaque jour ;
- robots et sessions admin exclus ; données brutes conservées 13 mois, puis agrégats seuls ;
- configuration visant l'exemption de consentement de la CNIL pour la mesure d'audience (finalité strictement statistique, données non croisées, non transmises à des tiers). **À faire confirmer lors de la relecture juridique (section 14).**
- tableau de bord : visiteurs uniques et pages vues (jour / semaine / mois), pages et œuvres les plus vues, provenance, mobile / ordinateur.
- collecte active dès la phase 3 pour disposer d'un historique au lancement.

### D2. Pas de statistiques de ventes dans l'admin
Retirés : chiffre d'affaires du tableau de bord (16.1), panier moyen, classements, graphiques, **export CSV comptable (16.3)**, entonnoir visites → paiements.
Conservé : la **gestion des commandes** (liste, paiements en attente, confirmation de réception du virement, expédition, annulation, rétractation), indispensable au parcours de vente.

### D3. Pas de double authentification
L'accès admin se fait par e-mail + mot de passe, rôle `admin` vérifié côté serveur et par RLS. Pas de 2FA/TOTP.

### D4. Changement des coordonnées bancaires
Page *Paramètres → Paiement* (titulaire, IBAN, BIC, banque). Garde-fous conservés (section 13.5) :
- validation de l'IBAN (clé mod 97) et du BIC ;
- re-saisie de l'IBAN + re-saisie du mot de passe admin ;
- aperçu « avant / après » puis confirmation ;
- e-mail d'alerte A3 à `ADMIN_NOTIFICATION_EMAIL` (valeurs masquées, auteur, date, IP) ;
- entrée dans `audit_log`.

Les coordonnées ne sont jamais codées en dur : écran de confirmation, e-mails, PDF et QR SEPA lisent `settings`.

### D5. Commandes en attente au moment d'un changement d'IBAN
Les commandes `pending_payment` et `payment_partial` **passent sur les nouvelles coordonnées** (pas de copie figée de l'IBAN par commande). Chaque client concerné reçoit un e-mail « Nos coordonnées bancaires ont été mises à jour » (nouveau gabarit **E14**) avec les nouvelles coordonnées, sa référence, le montant restant et une nouvelle proforma. La proforma est régénérée à la demande avec les coordonnées en vigueur.
Raison : éviter qu'un client paie sur un compte éventuellement fermé.
Point d'attention : cet e-mail ressemble à ce que ferait un escroc. Il rappelle donc de vérifier les coordonnées dans l'espace client ou par téléphone, et l'envoi est déclenché uniquement depuis l'admin, après la double saisie.

## 2026-12-04 — Ressources

### D6. Volume du catalogue : 550 œuvres
Le cahier des charges annonce 750 œuvres (150 par catalogue). Les ZIP fournis en contiennent 550 : Tableaux 150, Éditions d'art 150, Dessins sur papier 50, Sculptures et supports atypiques 150, Photographies 50. Le critère d'acceptation de la phase 2 est ramené à 550.

## 2026-12-04 — Phase 1 (fondations)

### D7. File d'attente des e-mails (`email_outbox`)
Ajout d'une table absente de la spec. Les fonctions SQL (commande, paiement, relances, IBAN…) y déposent les e-mails **dans la même transaction** que l'événement ; un traitement serveur les envoie ensuite via Resend (phase 7). `dedupe_key` unique : un e-mail n'est jamais envoyé deux fois, même si une tâche est relancée. `to_email` vide = adresse `ADMIN_NOTIFICATION_EMAIL`.

### D8. Notes internes séparées des commandes
`orders.internal_note` (spec) est remplacé par la table `order_notes`, lisible par l'admin uniquement, et `order_events` reçoit une colonne `visibility` (`customer` / `internal`). Raison : un client qui lit sa commande ne doit jamais voir une note interne, et la RLS filtre des lignes, pas des colonnes.

### D9. Paramètres publics : fonction `public_settings()` au lieu d'une vue
Renvoie `settings.data` sans la clé `private`. Une vue « security definer » est signalée comme risquée par l'analyseur Supabase ; la fonction fait la même chose de façon explicite.

### D10. Fonctions réservées au serveur
`create_order`, `process_reservations`, `request_withdrawal` et **`update_bank_details`** ne sont exécutables qu'avec la clé secrète. Le serveur fait les contrôles en amont (Turnstile, limitation de débit, et pour l'IBAN : session admin **et** re-saisie du mot de passe), puis appelle la fonction. Une session admin volée ne suffit donc pas à changer l'IBAN par l'API. `confirm_payment`, `cancel_order` et `update_settings` restent appelables par un utilisateur connecté et vérifient ses droits en interne.

### D11. IBAN de démonstration
Valeur par défaut : l'IBAN d'exemple des documentations (`FR76 3000 6000 0112 3456 7890 189`), titulaire « [DÉMO] ART ECLAT », `bank.is_demo = true`. Le premier `update_bank_details` passe `is_demo` à `false`. Phase 7 : avertissement « DÉMO » sur les instructions de virement et **commandes refusées en production tant que `is_demo` est vrai**.

### D12. Titulaire du compte distinct de la raison sociale
Les deux sont stockés séparément (`company.legal_name`, `bank.account_holder`) pour que la page Paiement de l'admin ne modifie que les coordonnées bancaires. La règle initiale sur l'identité entre les deux noms est précisée par D84 : un gestionnaire peut être titulaire du compte.

### D13. Autres choix
- Numéros de facture `FA-000001`, continus sans trou (compteur verrouillé dans la transaction de paiement, pas une séquence Postgres qui peut sauter des valeurs).
- Réservation jusqu'à **23 h 59 min 59 s (heure de Paris)** du 7e jour, comme dans l'exemple de la spec.
- Éditions : statut calculé (disponible tant qu'il reste du stock, « réservée » si tout le stock est pris par des commandes en attente, sinon « vendue »).
- `pg_cron` activé en phase 8 avec les relances.
- Connexion admin sur `/connexion` (page partagée avec les clients en phase 8) ; `/admin/*` renvoie un vrai 404 aux non-admins.
- Politiques d'écriture admin gardées en « for all » : la migration qui les scindait (optimisation recommandée par l'analyseur) a été refusée à la confirmation ; gain négligeable à 550 œuvres.

## 2026-12-04 — Phase 2 (import des données)

### D14. Photographies vendues en plusieurs formats (décision du propriétaire)
42 photographies sont proposées en 4 ou 5 formats de tirage, chacun à son prix (ex. 24 × 36 cm à 60 €, 60 × 90 cm sur aluminium à 360 €). Nouvelle table `artwork_variants` (libellé, dimensions, finition, prix, actif). L'acheteur choisit son format sur la fiche ; `create_order` exige un `variant_id` pour une œuvre qui a des formats actifs, prend le prix du format et le fige dans la ligne de commande (`order_items.variant_id` + `snapshot.variant_label`). Le stock reste porté par l'œuvre : ce sont les exemplaires restants de l'édition, tous formats confondus. `artworks.price_cents` = prix du plus petit format (« à partir de »).

### D15. Pièce unique ou édition, stock
Les fiches anciennes indiquent parfois « Pièce unique » pour des éditions numérotées. Ordre de priorité : exemplaires numérotés (« 2/40 ») ou formats de tirage → édition ; « N exemplaires », « édition limitée », « tirage limité » → édition ; sinon « Pièce unique » → pièce unique. Stock d'une édition = nombre d'exemplaires numérotés encore disponibles dans la fiche ; 1 si la fiche dit « disponible » sans exemplaire numéroté. Ce choix prudent évite de vendre un exemplaire qui n'existe plus ; le propriétaire ajuste le stock dans l'admin (liste dans `docs/import-report.md`).

### D16. Nettoyage des descriptions
Accordéons gardés : « À propos de l'œuvre », « Caractéristiques & style », « Authenticité & certificat », « À propos de [ARTISTE] ». Retirés : « Livraison, échange & avantages » (90 jours, bourse des échanges, retrait en galerie) et « Options de tirage » (remplacé par le choix du format). Dans le texte : liens vers le site partenaire, paragraphes « À découvrir aussi », mentions de galerie physique et phrases tronquées dans la fiche d'origine sont retirés ; « Art Génération » devient « Art Éclat » uniquement dans les phrases sur le certificat et la livraison. La liste « Caractéristiques » est reconstruite à partir des champs normalisés (« Toile sur châssis » au lieu de « TOILE SUR CHASSIS ») et ajoutée aux 192 fiches qui n'en avaient pas. Les tags techniques du partenaire (`seo-*`, `Paris`, `Galerie Lyon`…) ne sont pas importés.

### D17. Photos compressées avant envoi
Le projet Supabase est sur l'offre gratuite (1 Go de stockage) ; les photos font 911 Mo et les images du site 83 Mo. Chaque image est ramenée à 2 000 px au plus sur son grand côté, en qualité 82 (différence invisible à l'écran). Les PNG sans transparence deviennent des JPEG. La spec demandait la taille d'origine : elle est conservée tant qu'elle ne dépasse pas 2 000 px.

### D18. Relancer l'import
Une œuvre déjà importée (même URL d'origine) garde son slug et **son état de vente** (statut, stock, réservation) : après le premier import, c'est le site qui fait foi (une commande en cours ne doit pas être écrasée). Les autres champs sont mis à jour. Les collections, liens et textes modifiés dans l'admin sont conservés ; l'accueil et les menus ne sont créés que s'ils sont vides (`--reset-content` pour les régénérer).

### D19. Collections vides
Une collection citée par un menu ou l'accueil mais sans œuvre importée (Art brut, Miss.Tic, Dugudus, Pascale Jacquemond…) est créée **masquée** ; l'entrée de menu ou d'accueil qui y renvoie est désactivée. Aucun lien ne mène à une page vide. Elles se réactivent dans l'admin quand des œuvres arrivent.

### D20. Œuvre présente dans deux catalogues
« D'après Otto Dix » (Philippe Achermann) est dans « Éditions d'art » et « Dessins sur papier » avec la même URL : importée une fois (549 œuvres au lieu de 550), catalogue principal Éditions d'art, et reliée aussi à Dessins sur papier par `artwork_categories`.

### D21. Chemins d'images et visuels de catalogue
`categories.image_path`, `artists.photo_path` et les visuels de `home_sections` / `menus` sont préfixés par le bucket (`site/categories/tarek.jpg`, `artworks/<slug>/photo-2.jpg`) ; `artwork_images.path` reste relatif au bucket `artworks`. Aucun visuel n'est fourni pour les catalogues Tableaux, Dessins et Photographies : ils reçoivent la photo en situation d'une de leurs œuvres disponibles, modifiable dans l'admin.

### D22. Images du partenaire non reprises
Non envoyés : logo, favicon et image de partage du partenaire, visuel « 90 jours pour changer », carte cadeau à son nom et à son adresse, photos de ses galeries de Paris et Lyon (section « Nos galeries », diapositive n° 2 du carrousel). Les deux photos de sa galerie prévues par la spec (fond des « Arguments », bloc « Qui sommes-nous ») ne sont plus utilisées ni stockées : elles sont remplacées par des œuvres du catalogue en situation (voir D24), car Art Éclat n'a pas de lieu d'exposition.

### D23. Textes de l'accueil
Annexe 24.1 sans la phrase sur le partenariat avec Art Génération (« à conserver uniquement si le partenaire l'autorise »). Les chiffres des « Arguments » sont calculés sur le catalogue (« plus de 50 artistes », prix minimum réel) au lieu de « + 100 artistes » et « à partir de 20 € », qui ne correspondent pas aux œuvres importées. Les durées et montants viennent de `settings` à l'affichage (`{{reservation_days}}`, `{{shipping_price}}`, `{{shipping_delay}}`). « Des centaines d'éditions » devient « Des éditions limitées » (150 éditions importées). L'artiste phare est celui qui a le plus de tableaux disponibles (Rico Sab, cité par la spec, n'a pas d'œuvre importée) ; il se change dans l'admin.

## 2026-12-04 — Modèle de vente (décision du propriétaire)

### D24. Art Éclat, intermédiaire en dépôt-vente
Art Éclat ne possède pas les œuvres : il est intermédiaire entre des artistes et des particuliers. Modèle retenu par le propriétaire : **dépôt-vente (commissionnaire)**. Art Éclat vend en son nom, pour le compte de l'artiste, encaisse le virement sur son propre compte, puis reverse sa part à l'artiste. Le modèle « plateforme », où l'artiste serait le vendeur, est écarté : l'encaissement pour le compte d'un tiers est réglementé.

Pour l'acheteur, rien ne change par rapport à la spec : un seul vendeur (Art Éclat), une facture, un IBAN. La rétractation de 14 jours et les garanties légales sont assurées par Art Éclat. Le régime de TVA reste un paramètre, à faire valider par l'expert-comptable (le régime de la marge est l'une des options).

- **Expédition** : Art Éclat expédie lui-même. Délai et forfait de livraison inchangés (`settings`).
- **Reversements aux artistes** : pas de suivi dans l'admin (choix du propriétaire), ils sont gérés hors du site. Il n'y a donc pas de taux de commission en base.
- **Fiche œuvre (phase 5)** : le bloc « Authenticité & certificat » indique « Œuvre confiée par l'artiste, vendue et expédiée par Art Éclat ».
- **Certificat (phase 8)** : édité par Art Éclat, il nomme l'artiste et reprend la référence de l'œuvre.
- **CGV (phase 10)** : Art Éclat y figure comme vendeur. L'article « Authenticité » précise que les œuvres sont confiées par les artistes en dépôt-vente.
- **Stock des éditions** : il appartient à l'artiste. On garde 1 exemplaire tant que l'artiste n'a pas confirmé son stock (D15), et on corrige dans l'admin.
- **Accueil** : le texte « Qui sommes-nous » décrit ce rôle d'intermédiaire. Les photos de la galerie du partenaire sont remplacées par des œuvres du catalogue en situation : OBEY, « Ominous Ripples », en fond des « Arguments » ; L'Oiseau noir, « J'aime le chaos », pour « Qui sommes-nous ». Les deux se changent dans l'admin.

## 2026-12-04 — Ajout d'œuvres

### D25. Deuxième vague d'œuvres
Le propriétaire a ajouté deux ZIP « 151-180 » (150 œuvres). Le ZIP « 3 et 5 - Dessins + Photographies (051-150) » (200 œuvres) n'avait pas été placé dans `ressources/` à la phase 2 : il est importé aussi. Total : **899 œuvres**, 2 573 photos, 771 formats de tirage, 73 artistes. Stockage Supabase : 749 Mo sur 1 Go (offre gratuite). Une prochaine vague de taille comparable dépassera la limite : il faudra passer à l'offre Pro ou réduire les photos à 1 600 px. Les scripts d'import réessaient désormais les requêtes coupées par le réseau.

## 2026-12-04 — Phase 3 (structure globale)

### D26. Méga-menus : entrées en boutons
Les 5 entrées de la navigation ouvrent leur panneau au survol (100 ms), au clic ou au clavier (motif « disclosure » : bouton avec `aria-expanded`). Un clic ne mène donc pas directement à la collection : chaque panneau a un lien « Tout voir » vers la page principale de l'entrée. Le panneau se ferme sur Échap (le focus revient au bouton), quand le focus quitte la navigation et 200 ms après la sortie de la souris.

### D27. Bandeau d'annonce au-dessus de l'en-tête
La spec (7.1) le place au-dessus de l'en-tête ; sur la capture de référence, il est en dessous. On suit la spec. Les messages viennent de `settings.announcements`.

### D28. Pied de page
Bande de réassurance sur fond gris et liens sur fond blanc, comme sur la capture `10-pied-de-page.jpg` (la spec indiquait l'inverse). Les liens désactivés (collections vides, D19) ne s'affichent pas. Tant qu'aucun numéro WhatsApp n'est renseigné, « Conseils d'experts » renvoie vers `/contact` au lieu de WhatsApp, et le bouton WhatsApp flottant ne s'affiche pas. On n'invente pas de numéro.

### D29. Newsletter
L'inscription enregistre la preuve du consentement dans `newsletter_subscribers` : date, IP vérifiée et source « pied-de-page ». La case n'est pas pré-cochée. L'écriture passe par une action serveur. Contre les robots, un champ piège invisible est utilisé en attendant Turnstile. L'e-mail de confirmation (double opt-in) arrivera avec les e-mails transactionnels (Resend) ; d'ici là, `confirmed_at` reste vide et aucune lettre ne doit être envoyée aux adresses non confirmées.

### D30. Bandeau cookies
Il ne s'affiche d'office que si un outil de mesure ou de publicité est configuré (`settings.tracking`). Sans traceur, il n'y a rien à consentir, et l'afficher ajouterait une gêne inutile. Le lien « Gérer mes cookies » du pied de page l'ouvre toujours ; sans traceur, il explique que seuls des cookies nécessaires sont utilisés. Le choix est gardé 6 mois dans le navigateur, puis redemandé (recommandation CNIL). « Tout refuser » et « Tout accepter » ont le même style. Google Consent Mode v2 sera branché sur ce choix avec GA4 et Ads (phase 10).

### D31. Tiroirs et transitions de page
- **Tiroirs** : ils reposent sur l'élément natif `<dialog>` en mode modal. Le navigateur piège le focus, ferme sur Échap, rend le reste de la page inerte et rend le focus au bouton d'origine. Les animations sont en CSS (`@starting-style`) ; un navigateur ancien ouvre le tiroir sans animation.
- **Transitions de page** : elles utilisent le `<ViewTransition>` de React dans `app/(site)/template.tsx`. Sur un navigateur sans View Transitions, ainsi qu'avec les boutons Précédent et Suivant du navigateur, la page change sans animation (comportement de React).
- **Mouvement réduit** : il ne reste que des fondus de 150 ms.

### D32. Pages publiques et pages à part
- **Groupe de routes** : les pages publiques sont dans `app/(site)/`, qui ajoute l'en-tête, le pied de page, le bouton WhatsApp et le bandeau cookies. `/connexion` et `/admin` restent sans en-tête public.
- **Liens vers les pages à venir** : les icônes compte, favoris et panier, et les liens des menus, mènent à des pages construites dans les phases suivantes (collections en phase 4, panier en phase 7). D'ici là, le tiroir panier affiche son état vide.

### D33. Recherche
La fonction SQL `search_catalog` lit les données publiques (RLS) en plein texte français, sans tenir compte des accents. Chaque mot tapé est cherché comme début de mot (« obe » trouve OBEY), avec en plus une recherche approchante sur le titre. Les œuvres vendues passent en dernier. Le tiroir de recherche montre 6 œuvres et 4 artistes ; la page `/recherche?q=…` en montre 48 et n'est pas indexée.

## 2026-12-04 — Paiement et méga-menus (décisions du propriétaire)

### D34. « Paiement sécurisé » avant la commande, choix du moyen de paiement au checkout
Le propriétaire ne veut pas que le virement soit mis en avant avant l'achat : un visiteur pourrait hésiter. Cette décision remplace les points 2.5, 7.1 (message 1), 7.6 (réassurance, ligne basse, lien « Paiement par virement »), 8.12 (4e argument), 8.14 (étape 3), 8.17 (1re question) et 12.1 (point 1) de la spec.
- **Accueil, en-tête, bandeau d'annonce, pied de page, méta-description** : « Paiement sécurisé », sans nommer le moyen de paiement. Le 1er message d'annonce devient « PAIEMENT SÉCURISÉ — ŒUVRE RÉSERVÉE À VOTRE NOM PENDANT 7 JOURS » (migration 10, appliquée aussi à la base en ligne).
- **Fiche œuvre (phase 5)** : « Paiement sécurisé », avec un lien vers la page d'explication.
- **Panier et checkout (phase 7)** : le client choisit entre deux options. 1) **Virement bancaire**, présélectionné. 2) **« Carte bancaire ou prépayée — bientôt disponible »**, grisée et non cliquable. `settings.shop.show_card_unavailable` passe à `true`. Le jour venu, la carte sera branchée via un prestataire de paiement agréé (interface `PaymentProvider`, spec 12.10) et l'option sera activée dans l'admin.
- **Obligation légale maintenue** (spec 14.1) : les moyens de paiement acceptés doivent être indiqués au plus tard au début du processus de commande. Le panier et l'en-tête du checkout l'indiquent donc clairement.
- La page `/pages/paiement-par-virement` devient `/pages/paiement-securise` (phase 10) et présente les deux options.
- Toujours vrai (13.6) : « sécurisé » sans comparaison du type « plus sûr que la carte ». Libellé « bientôt disponible » plutôt que « indisponible », qui laisserait croire à une panne (spec 2.5).

### D35. Visuels des méga-menus
Chaque panneau affiche 3 ou 4 visuels ; un visuel sans image n'est jamais affiché.
- Retirés : le coffret et les cartels au nom d'Art Génération (« Éditions d'art », « Des signatures d'artistes ») et l'image Chuck Sperry en basse résolution. Ils ont aussi été supprimés du stockage. La collection « Éditions d'art » prend l'image « 04-editions-d-art » de la page artistes.
- Remplacés par des œuvres du catalogue : OBEY en situation (Éditions d'art), Samsofy (Photographies, ajouté à « Les œuvres »), Chuck Sperry, OBEY à la place de Miss.Tic (sans œuvre), Philippe Achermann (Des signatures d'artistes), Samsofy à la place de Pascale Jacquemond (sans œuvre).
- Carte cadeau : visuel généré à partir du logo Art Éclat (carte noire sur carte or, `scripts/lib/brand-visuals.ts`), complété par deux idées de cadeaux de la section « Nos sélections ». Remplaçable par une photo dans l'admin.

## 2026-12-04 — Phase 4 (collections)

### D36. Filtres calculés sur le catalogue en mémoire
Le catalogue public (environ 900 œuvres, sans les textes) est lu une fois, mis en cache (`cacheTag("artworks")`, invalidé à chaque commande ou modification), puis filtré, compté et trié en TypeScript (`lib/catalog/filters.ts`, module testé). Les compteurs des facettes sont donc exacts pour chaque combinaison, sans requête SQL par combinaison. Le tiroir reçoit une version compacte des données de la collection (environ 20 Ko pour tout le catalogue) pour mettre à jour « Voir les N œuvres » à chaque clic. À revoir au-delà de quelques milliers d'œuvres (fonction SQL de facettes).

### D37. Règles d'affichage des collections
- **« En stock uniquement »** masque les œuvres **vendues**. Une œuvre **réservée** reste visible avec le badge « RÉSERVÉE » : elle peut revenir en vente, et la fiche propose « Être prévenu ».
- **Tri « Pertinence »** : œuvres disponibles d'abord, puis réservées, puis vendues ; ensuite l'ordre manuel de la collection (`artwork_categories.position`), puis les gammes de prix mélangées (D41).
- **Prix « à partir de »** pour les photographies vendues en plusieurs formats (D14). Le filtre de prix porte sur ce prix minimal.
- **Facettes** : une facette qui n'a qu'une seule valeur dans la collection n'est pas affichée (ex. « Artiste » sur une page d'artiste).
- **URL** : `?taille=grand&prix=500-1500&stock=tout&tri=prix-croissant&page=2`. Les combinaisons de filtres et les tris sont en `noindex, follow` ; les pages 2, 3… sans filtre restent indexables. La densité de grille est une préférence du visiteur, gardée dans son navigateur, pas dans l'URL.
- **Nouvelle collection « Toutes les œuvres »** (`/collections/toutes-les-oeuvres`, règle `{ "all": true }`) : cible de « Tout voir » du menu « Les œuvres », du bouton « Voir toutes les œuvres » de l'accueil et du fil d'Ariane « Accueil / Œuvres / … ».
- **Textes d'introduction** : les collections n'ont pas encore de sous-titre ni de texte SEO ; le bloc repliable « En lire plus » s'affiche dès qu'un texte est saisi (rédaction en phase 10, saisie dans l'admin en phase 9).

### D38. Favoris et œuvres récemment consultées
Les favoris (cœur des cartes, compteur dans l'en-tête, page `/favoris`) et l'historique « Œuvres récemment consultées » sont gardés dans le navigateur (slugs uniquement). Les cartes sont relues côté serveur, donc le prix et le statut sont toujours à jour. La synchronisation des favoris avec `wishlists` arrive avec l'espace client (phase 8) ; l'historique est alimenté par la fiche œuvre (phase 5).

### D39. Page introuvable
Pages 404 en français (`app/not-found.tsx`, `app/(site)/not-found.tsx`). Pour une collection inconnue, la page est envoyée en flux pour que la navigation entre collections reste instantanée (préchargement commun, recommandation de Next.js 16) : elle affiche « Page introuvable » avec `noindex`, mais le code HTTP reste 200. Une adresse qui ne correspond à aucune page renvoie un vrai 404.

### D40. Collections d'artistes arrivés avec la 2e vague
Dugudus et Katsuko Kuroya avaient été créés comme collections vides et masquées (D19), avant l'arrivée de leurs œuvres (D25). L'import des images du site convertit désormais une telle collection en collection d'artiste visible dès que l'artiste a des œuvres. Les deux collections sont réactivées, ainsi que les entrées d'accueil qui y renvoient.

### D41. « Tout voir » : un mélange de toutes les gammes de prix
Demande du propriétaire : en ouvrant une collection (« Tout voir », « Voir toutes les œuvres »), le visiteur doit voir d'emblée des œuvres de tous les prix, pas une page entière d'éditions à 60 €. Avant ce changement, l'ordre par défaut suivait la date d'import, et la dernière vague importée (des tirages à 60–75 €) occupait toute la première page de « Toutes les œuvres ».
L'ordre « Pertinence » (par défaut) découpe désormais l'écart de prix de la collection en 4 gammes sur une échelle logarithmique (pour tout le catalogue : environ 40–150 €, 150–580 €, 580–2 200 €, 2 200–8 500 €), puis puise une œuvre dans chaque gamme à tour de rôle, dans un ordre qui change à chaque tour. Des gammes de même effectif auraient laissé la moitié de chaque page aux tirages de moins de 100 € (404 œuvres disponibles sur 797). Les gammes hautes, moins fournies, s'épuisent après quelques pages : les dernières pages contiennent surtout des éditions abordables. Il évite aussi deux œuvres du même artiste à la suite quand c'est possible. L'ordre est stable (calculé à partir du slug, pas au hasard), ce qui garde la pagination fiable. L'ordre manuel d'une collection reste prioritaire, les réservées et les vendues restent après les disponibles, et « Nouveautés » garde l'ordre chronologique. Les tris explicites (prix, nouveautés, dimensions) sont inchangés.

## 2026-12-04 — Phase 5 : fiche œuvre

### D42. Accordéons de la fiche générés à partir des données
- **« À propos de l'œuvre »** : la description de l'œuvre (`description_html`), sinon l'accordéon importé du même nom.
- **« Caractéristiques & style »** : liste reconstruite à chaque affichage à partir des champs (artiste, titre, type, style, sujet, technique, support, dimensions ou formats, couleurs, format, signature, référence). Suivent les liens « À découvrir aussi » vers les styles, le format et la collection de l'artiste. Corriger un champ dans l'admin (phase 9) corrige donc la fiche.
- **« Authenticité & certificat »** et **« Livraison, paiement & rétractation »** : textes Art Éclat communs à toutes les œuvres, avec les montants et délais de `settings`. Les versions importées sont ignorées : elles décrivaient des services du partenaire (collection personnelle, partage de photo) qui n'existent pas ici. Le bloc d'authenticité porte la mention de D24, « Œuvre confiée par l'artiste, vendue et expédiée par Art Éclat ».
- **« À propos de [ARTISTE] »** : biographie de l'artiste, accordéon masqué si elle est vide.

### D43. Fiches pré-calculées
Les 48 premières œuvres de « Toutes les œuvres » (ordre par défaut) sont calculées à la construction. Les autres le sont à la première visite, puis gardées en cache. La fiche est invalidée avec le catalogue (`artworks`) ou seule (`artwork:<slug>`). Comme pour les collections (D39), une œuvre inconnue affiche « Page introuvable » avec `noindex`.

### D44. Libellés de la fiche selon D34
- Disponibilité : « Disponible — expédiée sous 3 à 5 jours ouvrés après réception du **paiement** » (et non « du virement »).
- Mini-réassurance : « Paiement sécurisé — œuvre réservée à votre nom 7 jours après la commande » (lien vers `/pages/paiement-securise`), « Livraison assurée : 60 €, emballage sur mesure », « 14 jours pour changer d'avis ». La ligne « gratuit et sans partage de vos données bancaires » de la spec n'est pas reprise, car elle ne serait plus vraie une fois la carte activée.
- Le bouton WhatsApp « Une question sur cette œuvre ? » n'apparaît que si un numéro est saisi dans les réglages (aucun numéro inventé).

### D45. Panier dès la phase 5
« Ajouter au panier » doit fonctionner sur la fiche (6.11). Le panier est donc posé dès maintenant : stockage dans le navigateur (œuvre, format, quantité, jamais de prix), relecture côté serveur à chaque ouverture du tiroir, retrait annoncé d'une œuvre devenue réservée ou vendue, compteur dans l'en-tête. Le tiroir indique déjà les moyens de paiement (« Paiement sécurisé par virement bancaire (carte bancaire bientôt disponible) », obligation 14.1, D34). Le bouton « Passer la commande » mène à `/commande`, créée en phase 7 avec la page panier et la note de commande.

### D46. « Suivre » et « Être prévenu » sans compte
Les deux boutons demandent seulement une adresse e-mail. Les inscriptions sont enregistrées côté serveur (`artist_follows`, `availability_alerts`, tables fermées au public), avec un champ piège contre les robots. L'artiste suivi est aussi mémorisé dans le navigateur pour afficher « Suivi ». Les e-mails correspondants partent avec les e-mails transactionnels (phase 8), avec un lien de désinscription.

### D47. Galerie et recommandations
- Galerie : un seul jeu d'images sert aux deux affichages. Sur ordinateur, les miniatures pilotent le rail ; sur mobile, on fait défiler au doigt, avec des points. Sur mobile, la hauteur suit la 1re photo. La visionneuse permet le zoom à la molette, au pincement, au double clic, aux boutons et aux touches + et −, l'image se déplace une fois zoomée, et on passe d'une photo à l'autre au doigt ou aux flèches.
- « Du même artiste » : jusqu'à 12 œuvres disponibles, à partir de 2.
- « Vous aimerez aussi » : même catalogue (3 points), style commun (2), prix à ± 40 % (2), même format (1) ; au moins 3 points, au plus 2 œuvres par artiste, sans l'artiste de la fiche.

## 2026-12-04 — Phase 6 : accueil

### D48. Nouveautés tirées au sort (demande du propriétaire)
Toutes les œuvres avaient été publiées le jour de l'import : les « nouveautés » étaient simplement la dernière vague importée (des tirages à 60–75 €). À la demande du propriétaire, 30 œuvres disponibles ont été tirées au sort (le nombre de la collection « Nouveautés ») : 6 par catalogue, 30 artistes différents, de 40 € à 3 000 €. Elles ont reçu des dates de publication échelonnées du 28/11 au 04/12/2026, en alternant les catalogues. Les autres œuvres ont été reculées de 14 jours, en gardant leur ordre. La date de publication est la seule information modifiée ; rien n'est affiché comme une date réelle d'arrivée. Pour changer les nouveautés : modifier la date de publication dans l'admin (phase 9).

### D49. Carrousel d'accueil à 4 diapositives
Deux des quatre diapositives prévues étaient désactivées : la galerie du partenaire (D22) et Miss.Tic, qui n'a pas d'œuvre. Elles sont gardées désactivées dans le contenu, et deux diapositives tirées du catalogue les complètent : « Moustache Bleue » (« On aime la vie » en situation) et « Samsofy » (« Cafeinoman » en situation), qui mènent aux collections des artistes. Ordre : OBEY, Moustache Bleue, Chuck Sperry, Samsofy. Sans visuel mobile dédié, l'image paysage est recadrée au centre.
- Un bouton pause s'ajoute aux points (lecture automatique de plus de 5 s, critère WCAG 2.2.2). La lecture s'arrête aussi quand le focus clavier est dans le carrousel. Seule la diapositive visible est atteignable au clavier.
- En mouvement réduit : pas de lecture automatique, simple fondu.
- Sur mobile, les points passent au-dessus du bouton « ↓ » pour ne pas le chevaucher.

### D50. Contenus de l'accueil complétés
- **Arguments au défilement** : la carte blanche de gauche montre le logo Art Éclat pour « Plus de 70 artistes » (comme la capture 09), puis une œuvre du catalogue pour les trois autres blocs. Pour « À partir de 40 € », c'est l'œuvre à 40 € (« Have fun », Atsuko Ishii). Un bloc sans image affiche le logo. Sur mobile, chaque texte porte sa carte.
- **« Voir toutes les œuvres »** (Nouveautés) mène à « Toutes les œuvres », comme prévu par D37 (le contenu importé pointait vers « Nouveautés »).
- **Artiste phare** : le bouton « Découvrir les tableaux » mène à la collection de l'artiste, et non à `/artistes/…`, dont les pages ne sont pas encore construites. L'artiste phare montre d'abord ses tableaux disponibles, gammes de prix mélangées (D41). Ses autres œuvres ne servent que si aucun tableau n'est disponible.
- **Éditions d'art** : le sous-titre « Découvrez nos éditions » est un lien vers le catalogue des éditions (capture 07).
- **Univers artistiques** : « Art brut » reste masqué (collection vide, D19). Les 5 visuels restants occupent une rangée de 3, puis une rangée de 2 centrée.
- **Avis** et **Instagram** : non affichés (8.15, 8.16). La section d'avis apparaîtra dès qu'un avis réel est saisi dans l'admin ; aucun avis n'est inventé.
- **Texte SEO** : section prête mais désactivée tant que les textes ne sont pas rédigés (phase 10).

### D51. Textes de l'accueil à l'affichage
- Les `{{reservation_days}}`, `{{shipping_price}}`, `{{shipping_delay}}` et `{{withdrawal_days}}` sont remplacés par les valeurs de `settings`.
- La typographie française est corrigée à l'affichage (`lib/text.ts`) : espace insécable avant « : », espace fine insécable avant « ; ! ? », espaces insécables dans les guillemets. Les textes saisis dans l'admin n'ont donc pas à le faire.
- Un contenu mal formé (champ manquant, image hors des dossiers publics) masque l'élément concerné, jamais toute la page.
- Le cache de l'accueil se rafraîchit en quelques minutes. L'admin (phase 9) le videra immédiatement à chaque modification.
- Titre H1 de la page, lu par les lecteurs d'écran : « Art Éclat, galerie d'art contemporain en ligne ».


### D52. Carrousel d'accueil toutes les 2,5 s (décision du propriétaire)
La lecture automatique du carrousel passe de 4 s (spec 6.3) à 2,5 s. La transition en fondu-zoom dure toujours 1 s. Les pauses (survol, focus clavier, onglet caché, bouton pause) et l'absence de lecture automatique en mouvement réduit sont inchangées.

## 2026-12-04 — Phase 7 : panier, commande, instructions de virement

### D53. E-mails et PDF en développement
- Sans clé Resend (développement, tests), les e-mails ne partent pas : ils sont écrits dans `.emails/` (HTML, texte, pièces jointes), dossier ignoré par git. En production, l'absence de clé est une erreur.
- Les e-mails passent par la file `email_outbox`, remplie par les fonctions SQL. L'envoi est lancé juste après la commande, sans retarder l'affichage des instructions. Chaque e-mail est réservé avant l'envoi, pour ne jamais partir deux fois. En cas d'échec : nouvel essai après 5, 10, 20… minutes, 5 fois au plus, via `/api/cron/emails` (protégée par `CRON_SECRET`). La planification de cette route est mise en place en phase 8, avec `/api/cron/reservations`.
- La proforma utilise la police Helvetica des lecteurs PDF, qui n'a pas l'espace fine insécable : elle y est remplacée par une espace insécable. La proforma est générée à la première demande, puis conservée dans le stockage privé `documents`.

### D54. Accès aux instructions de virement
- Le lien de la page de confirmation porte le numéro de commande et un jeton aléatoire de 48 caractères, propre à chaque commande (le même lien figure dans l'e-mail 1). Sans jeton valide, le serveur répond 404 avant tout rendu, pour la page comme pour la proforma.
- Le panier (et sa note) est vidé dès que la commande est enregistrée, avant l'affichage des instructions.
- Les boutons « Suivre ma commande » et « Créez votre espace » (12.6, points 8 et 11) apparaîtront en phase 8, avec `/compte` et `/commande/suivi`. D'ici là, la page de confirmation sert de suivi : sa frise montre l'étape en cours. L'encadré anti-fraude renvoie au téléphone, pas encore à l'espace client.

### D55. Adresses et formulaire de commande
- Suggestions d'adresses en France : service d'adresses de l'État (Base adresse nationale, servie par la Géoplateforme de l'IGN, vers laquelle `api-adresse.data.gouv.fr` redirige). Gratuit, sans clé. Les suggestions sont une aide : l'adresse peut toujours être saisie librement, et à l'étranger le champ est libre.
- Tous les pays sont proposés, la France en premier. Hors Union européenne, le message sur les droits et taxes d'importation s'affiche sous le pays.
- Suggestion d'e-mail : seulement pour les domaines courants mal tapés (« gmial.com » → « gmail.com »). Elle propose, sans jamais corriger d'office.
- Le code de carte cadeau est vérifié dès sa saisie, pour afficher le total exact avant le bouton. La commande le revérifie et le débite dans la même transaction.
- La note du panier (« Ajouter une note ») est reprise au checkout et enregistrée avec la commande.
- Une œuvre réservée entre-temps par un autre acheteur : la commande n'est pas créée, l'œuvre est retirée du panier et le message la nomme, avec un lien vers les autres œuvres de l'artiste.

### D56. Protections du formulaire de commande
- Limitation de débit par IP : 8 commandes par tranche de 10 minutes, 10 essais de carte cadeau par tranche de 10 minutes. L'IP n'est jamais stockée en clair (empreinte salée). Si la base de limitation est indisponible, la commande reste possible : `create_order` fait ses propres contrôles.
- Cloudflare Turnstile est actif dès que ses deux clés sont renseignées. Sans clé (développement), la vérification est ignorée.
- Application de D11 : tant que les coordonnées bancaires sont celles de démonstration, le site en production refuse les commandes (« Les commandes en ligne ne sont pas encore ouvertes. Contactez-nous pour réserver cette œuvre. »). Les déploiements de prévisualisation Vercel restent utilisables pour les essais, avec le bandeau « DÉMO » sur les instructions, l'e-mail et la proforma.

### D57. Impression des instructions
« Imprimer » n'imprime que le contenu de la page : en-tête, pied de page, bandeau cookies et bouton WhatsApp sont masqués à l'impression.

## 2026-12-04 — Phase 8 : vie de la commande, espace client, rétractation

### D58. Tâches planifiées dans Supabase (offre Vercel gratuite)
- L'offre gratuite de Vercel ne permet pas de tâches planifiées assez fréquentes. Elles tournent donc dans Supabase (pg_cron) :
  - « art-eclat-reservations » : toutes les heures, à la 5e minute ;
  - « art-eclat-emails » : toutes les 5 minutes ;
  - « art-eclat-artistes-suivis » : chaque jour à 7 h UTC.
- Les tâches appellent le site (`/api/cron/reservations` et `/api/cron/emails`) avec pg_net, protégées par `CRON_SECRET`. C'est le site qui envoie les e-mails et met à jour le cache des pages : une œuvre libérée réapparaît aussitôt « disponible ».
- Mise en service, une fois le site déployé : créer dans Supabase Vault deux secrets.
  - `site_url` : l'adresse du site.
  - `cron_secret` : la même valeur que `CRON_SECRET` sur Vercel.
- Sans ces secrets, les réservations expirent quand même : la base les traite directement. En revanche, les e-mails restent en file d'attente jusqu'à l'activation.

### D59. Espace client par lien de connexion
- La connexion se fait sans mot de passe, par un lien envoyé par e-mail. Il est valable une heure et ne sert qu'une fois. L'e-mail part de notre propre expéditeur, avec la charte Art Éclat.
- Les comptes administrateurs ne peuvent pas se connecter par ce lien : la demande reçoit la même réponse, mais aucun e-mail ne part.
- À la première connexion, les commandes et les artistes suivis passés avec la même adresse e-mail sont rattachés au compte.
- Suppression du compte : il faut taper « SUPPRIMER ». Les commandes sont conservées pour les obligations comptables, mais détachées du compte.
- Pas encore d'adresses enregistrées ni de photo « mon œuvre chez moi » : non demandés par le parcours d'achat, ajoutables plus tard.

### D60. Suivi sans compte et annulation
- « Suivre ma commande » (`/commande/suivi`) : on saisit le numéro de commande et l'e-mail, puis le lien de suivi est envoyé à l'adresse de la commande. La réponse est identique, que la commande existe ou non, et un seul envoi est possible par quart d'heure.
- La page de commande renvoie vers l'espace client pour le suivi. Sans compte, le lien de l'e-mail suffit.
- Une commande non payée s'annule en deux clics depuis sa page, avec confirmation. L'œuvre est remise en vente immédiatement. Une commande payée ne s'annule pas : on passe par la rétractation.

### D61. Rétractation et remboursement
- Le formulaire de rétractation (`/renoncer-au-contrat`) demande le numéro de commande, l'e-mail, le nom et, au choix, l'IBAN de remboursement.
- L'accusé de réception, daté à la minute (heure de Paris), s'affiche à l'écran et part par e-mail. Il reprend la déclaration complète.
- Commande non payée : la rétractation l'annule. Commande payée : elle passe « rétractation demandée », et l'administrateur reçoit l'e-mail A2.
- Le lien du pied de page pointe vers `/renoncer-au-contrat`. Si le menu n'a pas ce lien, le pied de page l'ajoute lui-même : il doit toujours être visible.
- Remboursement par l'administrateur :
  - le montant est plafonné à la somme reçue ;
  - la commande devient « remboursée » si elle était en rétractation ou si tout ce qui a été reçu est rendu ; le remboursement d'un trop-perçu laisse la commande dans son statut ;
  - la remise en vente de l'œuvre est une case à cocher, après réception et vérification du retour ;
  - l'e-mail 11 n'affiche que l'IBAN masqué (pays, clé et 3 derniers caractères).
- Réactivation d'une commande annulée : réservation de 3 jours. La carte cadeau éventuelle est de nouveau débitée.

### D62. Facture et certificat
- La facture est émise à la confirmation du paiement complet. Son numéro (`FA-000001`, `FA-000002`…) vient d'un compteur sans trou, verrouillé dans la même transaction que le paiement.
- Le PDF est généré à la première demande, puis conservé tel quel dans le stockage privé `documents` : il n'est jamais réécrit. Il est joint à l'e-mail 5 « Paiement reçu ».
- Un paiement partiel ne produit pas de facture. Il prolonge la réservation et envoie l'e-mail 8 « Il manque… ».
- Il y a un certificat d'authenticité par œuvre. Il est édité par Art Éclat au nom de l'artiste (dépôt-vente, D24), disponible une fois la commande payée, et n'est plus proposé après un remboursement.
- Son numéro est celui de l'œuvre s'il existe, sinon `numéro de commande-n° de ligne`.

### D63. Livraison
L'administrateur saisit la date de livraison : elle fait courir le délai de rétractation. Aucune demande d'avis n'est envoyée (D65).

### D64. Tests de la phase 8
Les tests d'intégration simulent l'avancée de l'horloge sur la seule commande de test, en reculant ses dates, pour ne toucher à aucune autre commande de la base. Ils rendent ensuite le compteur de factures à sa valeur de départ : les numéros des vraies factures restent continus.
## 2026-12-05 — Phase 9 : back-office

### D65. Pas d'avis clients (décision du propriétaire)
Aucune section d'avis sur le site, aucun e-mail de demande d'avis après livraison, aucun module d'avis dans l'admin. La section « reviews » de l'accueil est désactivée et n'est plus proposée. La table `reviews` est gardée vide en base (choix du propriétaire : rien n'est supprimé).

### D66. Format automatique d'une œuvre
Quand l'admin ne choisit pas le format, il est déduit du plus grand côté : moins de 50 cm petit, moins de 90 cm moyen, moins de 130 cm grand, au-delà très grand. L'orientation est « carré » à 3 % près. Ces seuils correspondent aux œuvres importées.

### D67. Journal des modifications automatique
Toute écriture de l'admin sur les œuvres, formats, artistes, collections, sections d'accueil, menus, pages, FAQ et cartes cadeaux est inscrite dans `audit_log` par un déclencheur en base, avec seulement les champs modifiés (avant / après). Les paramètres, l'IBAN et les actions sur les commandes y étaient déjà. Le journal est en lecture seule dans l'admin.

### D68. Versions des pages
Chaque enregistrement d'une page garde la version précédente (`page_versions`). L'admin peut rétablir une ancienne version ; la version courante est alors elle-même conservée.

### D69. Création d'un artiste
Créer un artiste peut créer en même temps sa collection « artiste » (règle : toutes ses œuvres). Une collection manuelle reçoit les œuvres dans l'ordre saisi (une adresse de fiche ou un identifiant par ligne).

### D70. Mesure d'audience : collecte et conservation
La collecte prévue en D1 est branchée : chaque page publique envoie un signal à `/api/vue`, sans cookie ni stockage dans le navigateur. Ne sont pas comptés : les robots, l'administration, l'espace client, les pages de commande (numéros et jetons) et les visites de l'administrateur. Les pages vues brutes sont effacées après 13 mois par une tâche quotidienne dans Supabase ; aucun agrégat n'est gardé au-delà (option la plus simple). Un visiteur est compté une fois par jour, car l'empreinte change chaque jour.

### D71. Import du relevé bancaire
L'admin dépose l'export CSV de sa banque (séparateur « ; », « , » ou tabulation ; UTF-8 ou Windows-1252 ; montants et dates à la française). Seuls les crédits sont lus. Pour chaque virement, le site propose une commande en attente :
- d'abord par la référence de paiement trouvée dans le libellé, même écrite avec des espaces ou des tirets ;
- sinon par le montant exact restant dû, si une seule commande correspond (à vérifier).

Rien n'est validé automatiquement : chaque paiement est confirmé d'un clic, avec une confirmation supplémentaire quand le rapprochement n'est pas certain. Une empreinte de la ligne empêche d'enregistrer deux fois le même virement. Il n'y a pas d'export comptable (D2).

### D72. Changement d'IBAN
Le mot de passe ressaisi est vérifié par une connexion jetable à Supabase Auth (aucune session conservée), limitée à 5 essais par quart d'heure. Le serveur appelle ensuite `update_bank_details` avec la clé secrète. Les e-mails partent juste après la réponse :
- l'alerte A3 à l'administrateur ;
- un e-mail aux clients dont la commande attend un virement.

Le titulaire n'est pas prérempli tant que les coordonnées sont celles de démonstration. Le tableau de bord signale les coordonnées de démonstration.

### D73. Clients et newsletter
La page Clients fusionne acheteurs et comptes par e-mail : nombre de commandes, date de la dernière, compte, newsletter. Elle n'affiche ni montant dépensé ni classement (D2). L'export de la newsletter ne contient que les inscrits confirmés, avec la preuve du consentement : date, confirmation, origine, IP. Les exports CSV sont au format Excel français (« ; », BOM) et neutralisent les cellules qui commencent par « = + - @ ».

### D74. Paramètres
Les champs de la société sont obligatoires, car ils figurent sur les factures et les e-mails. Tant qu'une information n'est pas connue, on garde le texte « [À COMPLÉTER : …] ». Le délai de rétractation ne peut pas descendre sous 14 jours. Six annonces au plus dans le bandeau.

### D75. Tests de la phase 9
`supabase/tests/back_office.test.sql` vérifie le refus de toutes les fonctions d'administration pour un anonyme et pour un client, ainsi que le journal, les versions de pages, le relevé et l'IBAN (journal et alerte A3). Il s'exécute dans une transaction annulée : aucune donnée n'est conservée et aucun e-mail n'est envoyé.
## 2026-12-05 — Phase 10 : contenus, légal, SEO, mesure

### D76. Textes reliés aux paramètres
Les pages de contenu, les pages légales et la FAQ contiennent des repères `{{raison_sociale}}`, `{{siret}}`, `{{reservation_jours}}`, `{{livraison_forfait}}`… remplacés à l'affichage par les Paramètres (liste sous l'éditeur de page, code : `lib/content/tokens.ts`). Une information changée dans l'admin se met à jour partout, sans retoucher les textes. Une valeur pas encore connue reste affichée « [À COMPLÉTER : …] ». Un repère inconnu reste visible tel quel, pour être remarqué. `{{lien_annuaire}}` mène à la fiche officielle de l'entreprise une fois le SIRET (14 chiffres) saisi, sinon à l'accueil de l'annuaire.

### D77. Pages légales : gabarits à faire valider
Mentions légales, CGV (avec le formulaire type de rétractation en annexe et en PDF), politique de confidentialité et politique cookies sont créées dans la base, éditables et versionnées (D68). Chacune commence par « [À FAIRE VALIDER : …] », à supprimer après la relecture juridique. Les CGV reprennent D24 (dépôt-vente, Art Éclat seul vendeur) et D34 (virement ; carte « pas encore proposée »). La plateforme européenne de règlement en ligne des litiges n'est pas citée : elle a fermé en juillet 2025. Adresses : `/pages/…` pour le contenu, `/legal/…` pour le légal (type choisi dans l'admin).

### D78. FAQ et page « Paiement sécurisé » selon D34
La FAQ (footer, avant le panier) ne nomme pas le moyen de paiement : elle renvoie à la page « Paiement sécurisé ». Celle-ci présente les deux options (virement disponible, carte « bientôt disponible ») et le déroulé du virement de l'annexe 24.2. Phrase corrigée pour rester exacte (13.6) : le virement instantané « ne peut pas coûter plus cher qu'un virement classique » depuis janvier 2025, au lieu de « est gratuit ». Questions retirées : carte cadeau (pas encore en vente) et avis (D65).

### D79. Newsletter : double opt-in
L'inscription (pied de page, checkout) enregistre la preuve du consentement puis envoie un lien de confirmation signé ; tant qu'il n'est pas cliqué, l'adresse reste « non confirmée » et ne doit rien recevoir. Le clic mène à une page avec un bouton « Confirmer » (un antivirus qui ouvre les liens ne confirme rien). Depuis l'espace client, l'adresse est déjà prouvée par le lien de connexion : l'inscription est confirmée directement. Une réinscription après désinscription se confirme à nouveau. Les lettres partent depuis l'outil d'envoi du propriétaire : l'export CSV contient pour chaque inscrit son lien de désinscription personnel, à insérer dans chaque lettre. 5 demandes par heure et par IP.

### D80. Contact
Formulaire (nom, e-mail, téléphone et n° de commande facultatifs, sujet, message) envoyé à `ADMIN_NOTIFICATION_EMAIL`, avec l'adresse du visiteur en « répondre à ». Aucun accusé n'est envoyé au visiteur : le formulaire ne peut pas servir à écrire à un tiers. Champ piège, Turnstile, 5 messages par heure et par IP. Les messages ne sont pas stockés en base (simplicité) : ils restent dans la boîte de réception.

### D81. Nos artistes
`/artistes` liste les artistes qui ont au moins une œuvre publiée (ordre défini dans l'admin ou A → Z), avec le nombre d'œuvres disponibles. La page d'un artiste reste sa collection `/collections/[slug]` (déjà construite avec filtres, D40) ; `/artistes/[slug]` (adresse de la spec, utilisée par les menus et l'accueil) redirige de façon permanente vers cette collection ; un artiste inconnu renvoie vers `/artistes`. JSON-LD `Person` sur ces collections.

### D82. Mesure Google : rien avant consentement
- Le script gtag.js n'est ajouté à la page qu'après un « accepter » (mesure ou publicité). Il démarre avec les quatre signaux Consent Mode v2 refusés, puis reçoit le choix réel. Un retrait repasse les signaux à « refusé » et efface les cookies `_ga`, `_gcl_au` et `ae_gclid`.
- Identifiants : ceux des Paramètres, sinon `NEXT_PUBLIC_GA_MEASUREMENT_ID` / `NEXT_PUBLIC_GOOGLE_ADS_ID`. Sans identifiant, rien ne se charge et le bandeau ne s'affiche pas d'office (D30).
- Événements : `view_item_list`, `view_item`, `add_to_wishlist`, `add_to_cart`, `begin_checkout`, `place_order` (une fois, dans les 24 h suivant la commande). `purchase` part du serveur (Measurement Protocol, `GA_API_SECRET`) quand le paiement complet est confirmé, une seule fois, et seulement si l'acheteur avait accepté la mesure (identifiant `_ga` enregistré à la commande).
- `gclid` / `gbraid` / `wbraid` : lus à l'arrivée, gardés en mémoire, écrits dans le cookie `ae_gclid` (90 jours) seulement avec l'accord « publicité », puis copiés dans `orders.marketing` à la commande.
- Pas d'export des conversions hors ligne dans l'admin pour l'instant (D2 : admin simple). Les identifiants de clic sont enregistrés : l'export pourra être ajouté quand une campagne Google Ads sera lancée.

### D83. SEO
`sitemap.xml` : accueil, artistes, FAQ, contact, collections non vides, œuvres disponibles et réservées (les vendues restent en ligne mais sortent du plan), pages de contenu et légales. `robots.txt` exclut admin, compte, commande, panier, favoris, recherche, liens d'e-mail. JSON-LD ajoutés : `Organization` et `WebSite` + `SearchAction` (accueil, sans aucune valeur « à compléter »), `BreadcrumbList` (fiches et collections), `FAQPage`, `Person`. Image de partage par défaut : avatar de la marque.

### D84. Comptes de gestionnaires pour les virements
Le titulaire affiché peut être un gestionnaire mandaté par Art Éclat pour encaisser les paiements ; il n'a donc pas à porter le nom « Art Éclat ». Le nom exact du titulaire reste affiché dans les instructions et doit correspondre à l'IBAN. Les coordonnées peuvent changer : les clients dont la commande attend un virement sont avertis par e-mail et les instructions de leur page de commande sont actualisées. Les textes publics ne doivent pas promettre que les coordonnées ne changeront jamais ni déconseiller globalement un bénéficiaire différent.

### D84. Certificat spécimen
`/certificat-specimen.pdf` : le vrai gabarit de certificat, avec une œuvre et un acquéreur fictifs et un grand filigrane « SPÉCIMEN » (13.2). Lien depuis la page « Authenticité et certificats ».

### D85. Pied de page : identité courte
La ligne basse affiche la raison sociale et le SIRET (13.1), et le lien « Vérifier notre entreprise » dès qu'un SIRET valide est saisi.

### D86. Page de commande rendue à la demande
`npm run build` échouait sur `/commande/confirmation/[numero]` (depuis la phase 7) : l'en-tête, le bouton WhatsApp et la mesure des visites lisent l'adresse de la page, inconnue au moment du précalcul pour une page à paramètre sans liste préalable. Cette page est privée (numéro + jeton) : elle est désormais rendue à la demande (`instant = false`), comme l'espace client et l'admin. Une page de contenu inexistante (`/pages/…`) affiche la page introuvable avec `noindex` ; le code HTTP reste 200 (rendu en flux), comme pour les fiches œuvres.

### D87. Pas de Cloudflare Turnstile (décision du propriétaire)
Le propriétaire ne veut pas de protection anti-robot externe. Les clés `NEXT_PUBLIC_TURNSTILE_SITE_KEY` et `TURNSTILE_SECRET_KEY` restent vides : `verifyTurnstile` laisse alors passer. Restent actifs : la limitation de débit par adresse IP (commande, espace client, contact) et les champs pièges invisibles (contact, newsletter, alertes œuvre). Turnstile peut être réactivé plus tard en renseignant les deux clés, sans changement de code.

### D88. Lien de connexion en type « email »
Le lien de connexion de l'espace client était vérifié en type `magiclink`, qui échoue pour une adresse jamais vue (Supabase émet alors un jeton d'inscription). Il est désormais émis et vérifié en type `email`, qui accepte les deux ; les anciens liens `magiclink` / `signup` sont convertis à la vérification.

### D89. Administration à l'adresse /bif (décision du propriétaire)
L'administration passe de `/admin` à `/bif`, et sa connexion de `/connexion` à `/bif/connexion` ; `/admin` et `/connexion` répondent 404. Sans session admin, toute page `/bif/…` renvoie vers `/bif/connexion` sans rien afficher de l'administration ; les exports CSV restent en 404. Pour ne pas divulguer l'adresse : elle n'apparaît ni dans robots.txt ni dans le plan du site (pages en `noindex` par leurs métadonnées), ni dans le code chargé par les pages publiques (le bouton WhatsApp n'a plus de test sur ce chemin), et le lien « Connexion par mot de passe » de l'espace client est retiré (il menait à la connexion admin, inutile aux clients). C'est une couche de discrétion : la protection reste le contrôle du rôle admin côté serveur et la RLS.
