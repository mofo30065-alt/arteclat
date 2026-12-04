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
La spec (13.1) prévoit un paramètre unique. Les deux sont stockés séparément (`company.legal_name`, `bank.account_holder`) pour que la page Paiement de l'admin ne modifie que les coordonnées bancaires ; l'admin affichera un avertissement s'ils diffèrent (la vérification du bénéficiaire par la banque de l'acheteur échouerait).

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
