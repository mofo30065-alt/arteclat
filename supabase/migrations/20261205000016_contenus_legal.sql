-- Phase 10 : pages de contenu (annexes 24), pages légales (gabarits 14.5, À FAIRE VALIDER) et FAQ.
-- Les textes utilisent des repères {{…}} remplacés à l'affichage par les paramètres (`settings`) :
-- changer la raison sociale, le SIRET ou un délai dans l'admin met toutes les pages à jour.
-- Repères : voir lib/content/tokens.ts. Rien n'est écrasé : une page ou une FAQ déjà saisie est gardée.

insert into public.pages (slug, title, kind, body_html, seo) values

-- ---------------------------------------------------------------------------
-- Pages de contenu (11.5)
-- ---------------------------------------------------------------------------
('qui-sommes-nous', 'Qui sommes-nous', 'content', $html$
<h2>Art Éclat, galerie d'art contemporain en ligne</h2>
<p>Art Éclat est née d'une conviction simple : l'art contemporain doit être accessible à tous, où que l'on vive. Nous sélectionnons des œuvres originales et des éditions limitées d'artistes reconnus comme de talents à découvrir : peinture, street art, pop art, photographie, dessin et sculpture.</p>
<p>[À COMPLÉTER : phrase à garder seulement si la galerie Art Génération l'autorise] En partenariat avec la galerie Art Génération, présente à Paris et à Lyon, nous proposons une collection riche, pour tous les budgets, des éditions d'art aux pièces uniques de grand format.</p>
<h2>Des œuvres confiées par les artistes</h2>
<p>Les œuvres nous sont confiées par les artistes. {{raison_sociale}} les vend en son nom et les expédie lui-même : vous avez un seul interlocuteur, une seule facture, et vos droits (rétractation, garanties) s'exercent auprès de nous.</p>
<h2>Nos engagements</h2>
<ul>
<li><strong>Authenticité</strong> : chaque œuvre est accompagnée de son certificat d'authenticité.</li>
<li><strong>Livraison assurée</strong> : emballage adapté, transport assuré, numéro de suivi.</li>
<li><strong>Paiement sécurisé</strong> : votre œuvre est réservée à votre nom dès la commande, pendant {{reservation_jours}} jours.</li>
<li><strong>{{retractation_jours}} jours pour changer d'avis</strong>, directement en ligne.</li>
<li><strong>Des conseils</strong> : une question sur une œuvre, un format, un accrochage ? Écrivez-nous. {{horaires}}.</li>
</ul>
<h2>Qui est derrière Art Éclat ?</h2>
<p>{{raison_sociale}}, {{forme_juridique}} au capital de {{capital}}, SIRET {{siret}}, {{adresse}}. {{lien_annuaire}}</p>
$html$, '{"description": "Art Éclat, galerie d''art contemporain en ligne : œuvres originales et éditions limitées d''artistes, certificat d''authenticité, livraison assurée."}'),

('comment-acheter', 'Comment acheter une œuvre', 'content', $html$
<p>Acheter une œuvre sur Art Éclat se fait en cinq étapes simples. À chaque étape, vous savez où en est votre commande.</p>
<h2>1. Vous choisissez votre œuvre</h2>
<p>Chaque fiche présente l'œuvre en détail : photos, dimensions, technique, support, encadrement et disponibilité. Une question ? Écrivez-nous depuis la fiche : nous pouvons vous envoyer des photos supplémentaires.</p>
<h2>2. Vous passez commande</h2>
<p>Ajoutez l'œuvre à votre panier, puis renseignez vos coordonnées et votre adresse de livraison sur une seule page. Avant de valider, vous voyez le détail de la commande et le prix total, livraison comprise ({{livraison_forfait}} par commande).</p>
<h2>3. Votre œuvre est réservée à votre nom</h2>
<p>Dès la commande, l'œuvre est retirée de la vente et réservée pour vous pendant {{reservation_jours}} jours. Les instructions de paiement s'affichent aussitôt et vous sont envoyées par e-mail. Tout est expliqué sur la page <a href="/pages/paiement-securise">Paiement sécurisé</a>.</p>
<h2>4. Nous préparons et expédions votre œuvre</h2>
<p>Dès réception de votre paiement, vous recevez votre facture par e-mail. L'œuvre est emballée avec soin et expédiée sous {{delai_expedition}}, assurée pendant le transport, avec un numéro de suivi.</p>
<h2>5. Vous recevez votre œuvre</h2>
<p>Votre certificat d'authenticité vous attend dans votre espace client. Vous disposez de {{retractation_jours}} jours après réception pour changer d'avis, directement en ligne via le lien « Renoncer au contrat ici ».</p>
<p>Vous pouvez suivre votre commande à tout moment depuis votre espace client ou la page <a href="/commande/suivi">Suivre ma commande</a>.</p>
$html$, '{"description": "Comment acheter une œuvre sur Art Éclat : choix, commande, réservation à votre nom, expédition assurée et certificat d''authenticité."}'),

('paiement-securise', 'Paiement sécurisé', 'content', $html$
<p><strong>Simple, sans frais pour vous, et sans communiquer vos données de carte.</strong> Voici exactement comment se passe le paiement de votre œuvre.</p>
<h2>Les moyens de paiement</h2>
<ul>
<li><strong>Virement bancaire</strong> : disponible pour toutes les commandes.</li>
<li><strong>Carte bancaire ou prépayée</strong> : bientôt disponible.</li>
</ul>
<h2>1. Vous commandez, l'œuvre est réservée à votre nom</h2>
<p>Dès la validation de votre commande, l'œuvre est retirée de la vente et réservée pour vous pendant {{reservation_jours}} jours. Personne d'autre ne peut l'acheter pendant ce délai.</p>
<h2>2. Vous recevez nos coordonnées bancaires</h2>
<p>Elles s'affichent immédiatement à l'écran et vous sont envoyées par e-mail, avec une facture proforma : bénéficiaire, IBAN, BIC, montant exact et une référence unique à indiquer dans le motif du virement.</p>
<h2>3. Vous faites le virement depuis votre banque</h2>
<p>Depuis votre application ou votre espace bancaire, ajoutez le bénéficiaire en recopiant exactement le nom du titulaire du compte indiqué lors du paiement. Votre banque vérifie automatiquement que ce nom correspond bien à l'IBAN : vous devez voir une confirmation de correspondance. Indiquez la référence de commande dans le motif.</p>
<p><em>Astuce : choisissez le virement instantané. Depuis janvier 2025, il ne peut pas coûter plus cher qu'un virement classique, et votre paiement nous parvient en quelques secondes.</em></p>
<h2>4. Nous confirmons la réception et préparons votre œuvre</h2>
<p>Vous recevez un e-mail dès que votre paiement est enregistré, avec votre facture. L'œuvre est emballée avec soin et expédiée sous {{delai_expedition}}, assurée pendant le transport.</p>
<h2>5. Vous recevez votre œuvre</h2>
<p>Vous suivez la livraison avec le numéro de suivi. Votre certificat d'authenticité vous attend dans votre espace client.</p>
<h2>Pourquoi le virement ?</h2>
<ul>
<li>Aucune donnée de carte bancaire à saisir sur Internet.</li>
<li>Pas de frais de notre part : le virement est le plus souvent gratuit depuis votre banque en ligne.</li>
<li>Votre paiement va directement sur le compte de {{raison_sociale}}, sans intermédiaire.</li>
</ul>
<h2>Vos droits restent les mêmes</h2>
<p>Vous disposez de {{retractation_jours}} jours après réception pour changer d'avis, directement en ligne via le lien <a href="/renoncer-au-contrat">Renoncer au contrat ici</a>. Vous êtes alors remboursé par virement, frais de livraison inclus, dans les 14 jours. Les garanties légales de conformité et contre les vices cachés s'appliquent.</p>
<h2>Votre sécurité</h2>
<ul>
<li>Nos coordonnées bancaires ne changent jamais. Elles sont toujours consultables dans votre espace client.</li>
<li>Nous ne vous demanderons jamais par e-mail, SMS ou téléphone de payer sur un autre compte.</li>
<li>Vous pouvez vérifier notre entreprise sur l'annuaire officiel des entreprises : SIRET {{siret}}. {{lien_annuaire}}</li>
<li>Une question ? Écrivez-nous à {{email}} ou appelez le {{telephone}}.</li>
</ul>
<h2>Et si je ne fais pas le virement ?</h2>
<p>Rien n'est prélevé. Nous vous envoyons un rappel, puis la réservation expire automatiquement après {{reservation_jours}} jours et l'œuvre est remise en vente. Vous pouvez aussi annuler vous-même depuis votre page de commande.</p>
$html$, '{"description": "Paiement sécurisé sur Art Éclat : œuvre réservée à votre nom, coordonnées bancaires vérifiables, aucune donnée de carte à saisir."}'),

('livraison', 'Livraison et emballage', 'content', $html$
<h2>Un forfait unique</h2>
<p>La livraison coûte {{livraison_forfait}} par commande, quel que soit le nombre d'œuvres. Nous livrons en France et à l'étranger au même forfait. Hors Union européenne, des droits et taxes d'importation peuvent être demandés à la livraison par les douanes du pays de destination.</p>
<h2>Délais</h2>
<p>Votre œuvre est expédiée sous {{delai_expedition}} après réception de votre paiement. Vous recevez un e-mail avec le nom du transporteur et le numéro de suivi. Dans tous les cas, la livraison intervient au plus tard 30 jours après la commande.</p>
<h2>Un emballage adapté à chaque œuvre</h2>
<p>Chaque œuvre est protégée selon son format et sa fragilité : coins et angles renforcés, film de protection, carton rigide ou caisse. Elle est assurée pendant tout le transport.</p>
<h2>À la réception</h2>
<ul>
<li>Si possible, ouvrez le colis en présence du livreur.</li>
<li>En cas de dommage, notez des réserves précises sur le bon de livraison (par exemple « coin du cadre enfoncé »).</li>
<li>Prévenez-nous sous 48 h à {{email}} avec des photos du colis et de l'œuvre : nous nous occupons du reste avec le transporteur.</li>
</ul>
$html$, '{"description": "Livraison des œuvres Art Éclat : forfait unique par commande, emballage adapté, transport assuré et suivi."}'),

('authenticite', 'Authenticité et certificats', 'content', $html$
<h2>Un certificat pour chaque œuvre</h2>
<p>Chaque œuvre vendue par Art Éclat est accompagnée d'un certificat d'authenticité numéroté, délivré par {{raison_sociale}} au nom de l'artiste qui nous a confié l'œuvre.</p>
<h2>Ce que contient le certificat</h2>
<ul>
<li>la photo de l'œuvre ;</li>
<li>l'artiste, le titre, l'année si elle est connue ;</li>
<li>la technique, le support et les dimensions ;</li>
<li>la mention « pièce unique » ou le numéro d'exemplaire pour une édition ;</li>
<li>le numéro d'authenticité, la date et le nom de l'acquéreur.</li>
</ul>
<h2>Où le trouver ?</h2>
<p>Dès que votre paiement est confirmé, le certificat est disponible en PDF dans votre espace client, rubrique « Ma collection ». Vous pouvez le télécharger et l'imprimer à tout moment.</p>
<p><a href="/certificat-specimen.pdf">Voir un exemple de certificat (spécimen, PDF)</a></p>
<h2>Éditions d'art</h2>
<p>Les éditions d'art sont des tirages en nombre limité, numérotés et le plus souvent signés par l'artiste. Le tirage et le numéro d'exemplaire sont indiqués sur la fiche de l'œuvre et sur le certificat.</p>
$html$, '{"description": "Authenticité des œuvres Art Éclat : certificat numéroté pour chaque œuvre, disponible dans votre espace client."}'),

-- ---------------------------------------------------------------------------
-- Pages légales (14.5) : gabarits à faire valider par un professionnel du droit
-- ---------------------------------------------------------------------------
('mentions-legales', 'Mentions légales', 'legal', $html$
<p>[À FAIRE VALIDER : modèle à faire relire par un professionnel du droit avant la mise en ligne, puis supprimer ce paragraphe.]</p>
<h2>Éditeur du site</h2>
<p>Le site {{site}} est édité par {{raison_sociale}}, {{forme_juridique}} au capital de {{capital}}, immatriculée au {{rcs}}, SIRET {{siret}}, n° de TVA intracommunautaire {{tva_intra}}, dont le siège est situé {{adresse}}.</p>
<p>Téléphone : {{telephone}}. E-mail : {{email}}.</p>
<p>{{lien_annuaire}}</p>
<h2>Directeur de la publication</h2>
<p>{{directeur_publication}}</p>
<h2>Hébergement</h2>
<p>Site : {{hebergeur}}</p>
<p>Base de données, comptes clients et fichiers : Supabase Inc. ; données stockées dans l'Union européenne (région de Paris).</p>
<h2>Propriété intellectuelle et crédits</h2>
<p>Les œuvres présentées sur ce site restent la propriété de leurs auteurs. Leurs reproductions sont publiées avec l'accord des artistes, pour la seule présentation des œuvres à la vente. Toute reproduction, même partielle, des œuvres, photographies, textes et éléments graphiques du site est interdite sans autorisation écrite.</p>
<p>Crédits photographiques : [À COMPLÉTER : crédits photos et accord du partenaire Art Génération sur l'usage des photos et des textes].</p>
<h2>Données personnelles et cookies</h2>
<p>Voir notre <a href="/legal/confidentialite">politique de confidentialité</a> et notre <a href="/legal/cookies">politique cookies</a>.</p>
$html$, '{"description": "Mentions légales du site Art Éclat : éditeur, directeur de la publication, hébergeur, propriété intellectuelle."}'),

('cgv', 'Conditions générales de vente', 'legal', $html$
<p>[À FAIRE VALIDER : modèle à faire relire par un professionnel du droit avant la mise en ligne, puis supprimer ce paragraphe.]</p>
<h2>1. Objet et champ d'application</h2>
<p>Les présentes conditions générales de vente (CGV) régissent les ventes d'œuvres d'art conclues sur le site {{site}} entre {{raison_sociale}}, {{forme_juridique}} au capital de {{capital}}, {{rcs}}, SIRET {{siret}}, TVA {{tva_intra}}, {{adresse}}, téléphone {{telephone}}, e-mail {{email}} (le « Vendeur ») et toute personne physique agissant en qualité de consommateur (le « Client »). Elles s'appliquent à l'exclusion de toutes autres conditions. La version applicable est celle acceptée lors de la commande.</p>
<h2>2. Les œuvres</h2>
<p>Le site présente des œuvres originales (pièces uniques) et des éditions d'art (tirages limités et numérotés). Les œuvres sont confiées au Vendeur par les artistes en dépôt-vente : le Vendeur les vend en son nom et en assure l'expédition. Il est l'unique interlocuteur du Client pour la commande, le paiement, la livraison, la rétractation et les garanties.</p>
<p>Les caractéristiques essentielles de chaque œuvre (artiste, titre, technique, support, dimensions, pièce unique ou numéro d'exemplaire, encadrement) figurent sur sa fiche. Les photographies sont aussi fidèles que possible ; de légères différences de couleur peuvent subsister selon l'écran utilisé.</p>
<h2>3. Prix</h2>
<p>Les prix sont indiqués en euros, toutes taxes comprises (TTC). {{mention_tva}}. Les frais de livraison s'ajoutent au prix : forfait de {{livraison_forfait}} par commande, indiqué avant la validation de la commande. Le prix applicable est celui affiché au moment de la commande.</p>
<h2>4. Commande</h2>
<p>Le Client sélectionne une ou plusieurs œuvres, renseigne ses coordonnées, vérifie le détail de sa commande et son prix total, peut corriger ses informations, puis accepte les présentes CGV et valide la commande en cliquant sur le bouton « Commander avec obligation de paiement ». La commande est confirmée sans délai à l'écran et par e-mail, avec une facture proforma au format PDF.</p>
<h2>5. Paiement et réservation</h2>
<p>Le paiement s'effectue par virement bancaire, sur le compte du Vendeur dont les coordonnées sont communiquées à l'écran, par e-mail et sur la facture proforma. Le paiement par carte bancaire n'est pas encore proposé.</p>
<p>Dès la commande, les œuvres commandées sont réservées au nom du Client pendant {{reservation_jours}} jours. À défaut de réception du paiement complet dans ce délai, et après un rappel, la commande est automatiquement annulée, sans frais, et les œuvres sont remises en vente. En cas de paiement partiel, la réservation est prolongée de quelques jours pour permettre le paiement du solde. Le Client peut annuler gratuitement une commande non payée depuis sa page de commande.</p>
<p>La facture définitive est adressée par e-mail à réception du paiement complet. La propriété de l'œuvre est transférée au Client au paiement complet du prix.</p>
<h2>6. Livraison</h2>
<p>Les œuvres sont expédiées sous {{delai_expedition}} après réception du paiement complet, et livrées au plus tard 30 jours après la commande. Elles sont emballées avec soin et assurées pendant le transport. Le Client reçoit un numéro de suivi.</p>
<p>Le risque de perte ou d'endommagement est transféré au Client au moment où il prend physiquement possession de l'œuvre. Le Client est invité à vérifier le colis à la livraison, en présence du livreur si possible, à émettre des réserves précises auprès du transporteur en cas de dommage, et à prévenir le Vendeur sous 48 heures avec des photos.</p>
<p>Pour une livraison hors de l'Union européenne, des droits et taxes d'importation peuvent être demandés au Client par les douanes du pays de destination.</p>
<h2>7. Droit de rétractation</h2>
<p>Le Client dispose d'un délai de {{retractation_jours}} jours à compter de la réception de l'œuvre pour se rétracter, sans avoir à motiver sa décision.</p>
<p>Il peut exercer ce droit en ligne, gratuitement, via le lien « Renoncer au contrat ici » présent en bas de chaque page du site, dans son espace client et dans les e-mails de confirmation et d'expédition : il renseigne ses nom et prénom, la commande concernée et l'adresse e-mail où recevoir l'accusé de réception, puis clique sur « Confirmer la rétractation ». Un accusé de réception reprenant la déclaration, avec la date et l'heure, lui est adressé immédiatement par e-mail. Le Client peut aussi utiliser le formulaire type ci-dessous ou toute autre déclaration dénuée d'ambiguïté.</p>
<p>Le Client renvoie l'œuvre au plus tard 14 jours après sa rétractation, de préférence dans son emballage d'origine. {{frais_retour}}</p>
<p>Le Vendeur rembourse toutes les sommes versées, y compris les frais de livraison standard, au plus tard 14 jours après la décision de rétractation, par virement. Il peut différer le remboursement jusqu'à la récupération de l'œuvre ou jusqu'à ce que le Client ait fourni une preuve de son expédition. La responsabilité du Client peut être engagée en cas de dépréciation de l'œuvre résultant de manipulations autres que celles nécessaires pour établir sa nature, ses caractéristiques et son bon fonctionnement.</p>
<p>Une commande non encore payée est simplement annulée par la rétractation.</p>
<h2>8. Garanties légales</h2>
<p>Le Client bénéficie de la garantie légale de conformité (articles L. 217-3 et suivants du Code de la consommation) pendant deux ans à compter de la délivrance de l'œuvre, et de la garantie des vices cachés (articles 1641 et suivants du Code civil) pendant deux ans à compter de la découverte du vice. Pour les mettre en œuvre, il contacte le Vendeur à {{email}}.</p>
<h2>9. Authenticité</h2>
<p>Chaque œuvre est accompagnée d'un certificat d'authenticité délivré par le Vendeur au nom de l'artiste, disponible dans l'espace client après le paiement.</p>
<h2>10. Responsabilité</h2>
<p>Le Vendeur est responsable de la bonne exécution de la commande. Sa responsabilité ne peut être engagée en cas de force majeure ou de fait du Client.</p>
<h2>11. Données personnelles</h2>
<p>Les données du Client sont traitées pour la gestion de sa commande, conformément à notre <a href="/legal/confidentialite">politique de confidentialité</a>.</p>
<h2>12. Médiation de la consommation</h2>
<p>En cas de litige, le Client adresse d'abord une réclamation écrite au Vendeur. À défaut de solution, il peut recourir gratuitement au médiateur de la consommation : {{mediateur}}, {{mediateur_site}}.</p>
<h2>13. Droit applicable</h2>
<p>Les présentes CGV sont soumises au droit français. Le Client consommateur conserve la protection que lui assurent les dispositions impératives de la loi de son pays de résidence.</p>
<h2>Annexe : formulaire type de rétractation</h2>
<p>(Complétez et renvoyez ce formulaire uniquement si vous souhaitez vous rétracter du contrat. Le plus simple : le lien <a href="/renoncer-au-contrat">Renoncer au contrat ici</a>.)</p>
<p>À l'attention de {{raison_sociale}}, {{adresse}}, {{email}} :</p>
<p>Je vous notifie par la présente ma rétractation du contrat portant sur la vente de l'œuvre ci-dessous :<br />Commandée le / reçue le :<br />Numéro de commande :<br />Nom et prénom du consommateur :<br />Adresse du consommateur :<br />Signature du consommateur (uniquement en cas de notification sur papier) :<br />Date :</p>
<p><a href="/legal/formulaire-retractation.pdf">Télécharger le formulaire type de rétractation (PDF)</a></p>
$html$, '{"description": "Conditions générales de vente d''Art Éclat : prix, commande, paiement et réservation, livraison, rétractation, garanties."}'),

('confidentialite', 'Politique de confidentialité', 'legal', $html$
<p>[À FAIRE VALIDER : modèle à faire relire par un professionnel du droit avant la mise en ligne, puis supprimer ce paragraphe.]</p>
<h2>Responsable du traitement</h2>
<p>{{raison_sociale}}, {{adresse}}, {{email}}.</p>
<h2>Données traitées, finalités et bases légales</h2>
<ul>
<li><strong>Commandes et livraison</strong> : identité, coordonnées, adresses, contenu de la commande, paiements. Base légale : exécution du contrat.</li>
<li><strong>Facturation et comptabilité</strong> : factures et pièces comptables. Base légale : obligation légale.</li>
<li><strong>Espace client</strong> : adresse e-mail de connexion, commandes, artistes suivis. Base légale : exécution du contrat.</li>
<li><strong>Rétractation</strong> : déclaration, date et heure, IBAN de remboursement si vous le donnez. Base légale : obligation légale.</li>
<li><strong>Newsletter, alertes « Être prévenu » et artistes suivis</strong> : adresse e-mail, preuve du consentement (date, adresse IP, origine). Base légale : consentement, retirable à tout moment par le lien présent dans chaque e-mail.</li>
<li><strong>Messages envoyés par le formulaire de contact</strong> : nom, e-mail, message. Base légale : intérêt légitime à répondre à vos demandes.</li>
<li><strong>Mesure d'audience interne</strong> : pages vues, provenance, type d'appareil, sans cookie ; l'adresse IP n'est pas conservée. Base légale : intérêt légitime.</li>
<li><strong>Mesure d'audience et publicité Google</strong> (Google Analytics, Google Ads) : uniquement avec votre accord, via le bandeau cookies. Base légale : consentement.</li>
<li><strong>Sécurité du site</strong> (protection contre les robots, limitation des envois) : base légale : intérêt légitime.</li>
</ul>
<h2>Durées de conservation</h2>
<ul>
<li>Commandes et factures : 10 ans (obligations comptables).</li>
<li>Compte client : jusqu'à sa suppression, que vous pouvez demander à tout moment depuis votre espace ; les commandes sont alors conservées pour les seules obligations comptables.</li>
<li>Newsletter et alertes : jusqu'à votre désinscription, ou 3 ans sans ouverture de compte ni commande.</li>
<li>Messages de contact : 3 ans après le dernier échange.</li>
<li>Pages vues (mesure interne) : 13 mois.</li>
<li>Choix concernant les cookies : 6 mois.</li>
</ul>
<h2>Destinataires</h2>
<p>Vos données sont destinées à {{raison_sociale}} et à ses prestataires, qui les traitent pour son compte : hébergement du site ({{hebergeur}}), base de données et comptes (Supabase, données stockées dans l'Union européenne), envoi des e-mails (Resend), protection contre les robots (Cloudflare Turnstile), transporteurs pour la livraison, et, avec votre accord, Google (mesure d'audience et publicité). Elles ne sont jamais vendues.</p>
<h2>Transferts hors de l'Union européenne</h2>
<p>Certains prestataires (envoi des e-mails, hébergement du site, Google) peuvent traiter des données aux États-Unis. Ces transferts sont encadrés par le cadre de protection des données UE–États-Unis ou par les clauses contractuelles types de la Commission européenne.</p>
<h2>Vos droits</h2>
<p>Vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité de vos données, ainsi que du droit de définir des directives sur leur sort après votre décès. Pour les exercer, écrivez à {{email}}. Vous pouvez aussi introduire une réclamation auprès de la CNIL (<a href="https://www.cnil.fr">www.cnil.fr</a>).</p>
$html$, '{"description": "Politique de confidentialité d''Art Éclat : données traitées, finalités, durées de conservation, destinataires et vos droits."}'),

('cookies', 'Politique cookies', 'legal', $html$
<p>[À FAIRE VALIDER : modèle à faire relire par un professionnel du droit avant la mise en ligne, puis supprimer ce paragraphe.]</p>
<h2>Votre choix</h2>
<p>Les cookies de mesure d'audience et de publicité ne sont déposés qu'avec votre accord. Vous pouvez accepter, refuser ou choisir catégorie par catégorie, et changer d'avis à tout moment avec le lien « Gérer mes cookies » en bas de chaque page. Votre choix est conservé 6 mois, puis vous est redemandé.</p>
<h2>Cookies nécessaires (sans accord)</h2>
<ul>
<li><strong>Session et connexion</strong> (cookies <code>sb-…</code>) : vous garder connecté à votre espace client.</li>
<li><strong>Panier, favoris, œuvres récemment consultées</strong> : enregistrés dans votre navigateur.</li>
<li><strong>Votre choix sur les cookies</strong> : enregistré dans votre navigateur pendant 6 mois.</li>
<li><strong>Protection contre les robots</strong> (Cloudflare Turnstile) sur les formulaires.</li>
</ul>
<h2>Mesure d'audience interne (sans cookie)</h2>
<p>Nous comptons les pages vues de façon anonyme, sans cookie ni stockage dans votre navigateur et sans conserver votre adresse IP, à des fins strictement statistiques. Ces données ne sont ni croisées avec d'autres, ni transmises à des tiers, et sont effacées après 13 mois.</p>
<h2>Mesure d'audience Google Analytics (avec votre accord)</h2>
<p>Cookies <code>_ga</code> et <code>_ga_…</code>, durée 13 mois : savoir quelles pages et quelles œuvres vous intéressent, pour améliorer le site.</p>
<h2>Publicité Google Ads (avec votre accord)</h2>
<p>Cookies <code>_gcl_au</code> et <code>ae_gclid</code>, durée 90 jours : savoir si une visite venue d'une annonce a abouti à une commande, pour mesurer l'efficacité de nos annonces.</p>
$html$, '{"description": "Politique cookies d''Art Éclat : cookies nécessaires, mesure d''audience et publicité uniquement avec votre accord."}')

on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- FAQ (24.3, adaptée : pas de nom du moyen de paiement avant le panier, D34 ; pas d'avis, D65)
-- ---------------------------------------------------------------------------
insert into public.faq (category, question, answer_html, position)
select category, question, answer_html, position
from (values
  ('Commande et paiement', 'Comment se passe le paiement ?',
   '<p>Le paiement est sécurisé et vous ne saisissez aucune donnée de carte. Après votre commande, les instructions s''affichent à l''écran et vous sont envoyées par e-mail, avec une référence unique. Dès réception de votre paiement, nous vous le confirmons par e-mail et expédions votre œuvre. <a href="/pages/paiement-securise">Tout savoir sur le paiement</a></p>', 1),
  ('Commande et paiement', 'Combien de temps l''œuvre m''est-elle réservée ?',
   '<p>{{reservation_jours}} jours à compter de la commande. La date limite exacte figure sur votre page de commande et dans nos e-mails.</p>', 2),
  ('Commande et paiement', 'J''ai oublié d''indiquer la référence de commande avec mon paiement.',
   '<p>Pas d''inquiétude : envoyez-nous votre numéro de commande à {{email}} et nous rapprochons votre paiement manuellement.</p>', 3),
  ('Commande et paiement', 'Ma banque m''indique que le nom du bénéficiaire ne correspond pas.',
   '<p>N''envoyez pas le paiement et contactez-nous immédiatement au {{telephone}} ou à {{email}}. Le bénéficiaire exact est le titulaire du compte indiqué dans vos instructions de virement.</p>', 4),
  ('Commande et paiement', 'Puis-je annuler ma commande ?',
   '<p>Oui. Tant qu''elle n''est pas payée, vous l''annulez en deux clics depuis votre page de commande : vous n''avez rien à payer et l''œuvre est remise en vente. Après le paiement, vous pouvez exercer votre droit de rétractation.</p>', 5),
  ('Livraison', 'Quels sont les frais et délais de livraison ?',
   '<p>Forfait de {{livraison_forfait}} par commande, quel que soit le nombre d''œuvres. Expédition sous {{delai_expedition}} après réception du paiement, livraison assurée. <a href="/pages/livraison">Tout savoir sur la livraison</a></p>', 6),
  ('Livraison', 'Livrez-vous hors de France ?',
   '<p>Oui, partout dans le monde au même forfait. Hors Union européenne, des droits et taxes d''importation peuvent être demandés à la livraison par les douanes du pays de destination.</p>', 7),
  ('Livraison', 'Que faire si le colis est abîmé à la livraison ?',
   '<p>Ouvrez le colis en présence du livreur si possible, notez des réserves précises sur le bon de livraison et prévenez-nous sous 48 h avec des photos.</p>', 8),
  ('Œuvres et authenticité', 'Les œuvres sont-elles authentiques ?',
   '<p>Oui. Chaque œuvre est accompagnée d''un certificat d''authenticité numéroté, également disponible dans votre espace client. <a href="/pages/authenticite">En savoir plus</a></p>', 9),
  ('Œuvres et authenticité', 'Puis-je voir l''œuvre avant d''acheter ?',
   '<p>[À COMPLÉTER : selon l''accord avec le partenaire.] Nous pouvons vous envoyer des photos ou une vidéo supplémentaires : écrivez-nous depuis la fiche de l''œuvre.</p>', 10),
  ('Rétractation et retours', 'Puis-je changer d''avis ?',
   '<p>Oui, vous disposez de {{retractation_jours}} jours après réception. Utilisez le lien <a href="/renoncer-au-contrat">Renoncer au contrat ici</a>, en bas de chaque page ou dans votre espace client.</p>', 11),
  ('Rétractation et retours', 'Quand suis-je remboursé ?',
   '<p>Au plus tard 14 jours après votre rétractation, frais de livraison inclus. Nous pouvons attendre d''avoir récupéré l''œuvre ou reçu la preuve de son envoi. {{frais_retour}}</p>', 12)
) as v(category, question, answer_html, position)
where not exists (select 1 from public.faq);
