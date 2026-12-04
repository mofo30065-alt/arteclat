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
