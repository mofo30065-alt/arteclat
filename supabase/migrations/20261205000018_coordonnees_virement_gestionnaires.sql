-- Clarifie le titulaire des comptes de paiement et les notifications en cas de changement.
-- Les remplacements exacts évitent d'écraser les contenus personnalisés dans l'administration.
update public.pages
set body_html = replace(
  replace(
    replace(
      replace(
        body_html,
        $oldstep$<p>Depuis votre application ou votre espace bancaire, ajoutez le bénéficiaire en recopiant exactement le nom du titulaire du compte indiqué lors du paiement. Votre banque vérifie automatiquement que ce nom correspond bien à l'IBAN : vous devez voir une confirmation de correspondance. Indiquez la référence de commande dans le motif.</p>$oldstep$,
        $newstep$<p>Le bénéficiaire peut être un gestionnaire mandaté par Art Éclat pour encaisser les paiements ; son nom peut donc différer de « Art Éclat ». Recopiez exactement le titulaire indiqué dans vos instructions. Votre banque vérifie que ce nom correspond à l'IBAN : si elle signale une non-correspondance, n'effectuez pas le virement et contactez-nous. Indiquez la référence de commande dans le motif.</p>
<p>Les coordonnées de virement peuvent être modifiées. Si elles changent alors que votre commande attend un paiement, nous vous envoyons les nouvelles instructions par e-mail et mettons à jour votre page de commande. Utilisez toujours les coordonnées les plus récentes qui y sont indiquées.</p>$newstep$
      ),
      $oldpayment$<li>Votre paiement va directement chez {{raison_sociale}}.</li>$oldpayment$,
      $newpayment$<li>Votre paiement est encaissé pour Art Éclat par le gestionnaire désigné dans vos instructions.</li>$newpayment$
    ),
    $oldsecurity$<li>Nos coordonnées bancaires ne changent jamais. Elles sont toujours consultables dans votre espace client.</li>
<li>Nous ne vous demanderons jamais par e-mail, SMS ou téléphone de payer sur un autre compte.</li>$oldsecurity$,
    $newsecurity$<li>Utilisez toujours les dernières coordonnées affichées sur la page de votre commande ou dans notre dernier e-mail de mise à jour.</li>
<li>Le titulaire du compte peut être un gestionnaire mandaté par Art Éclat pour encaisser les paiements.</li>$newsecurity$
  ),
  $oldfaq$<p>N'envoyez pas le paiement et contactez-nous immédiatement au {{telephone}} ou à {{email}}. Le bénéficiaire exact est le titulaire du compte indiqué dans vos instructions de virement.</p>$oldfaq$,
  $newfaq$<p>Le compte peut être au nom d'un gestionnaire mandaté par Art Éclat pour encaisser les paiements. Vérifiez le nom du bénéficiaire et l'IBAN dans les instructions les plus récentes de votre commande. Si votre banque signale une non-correspondance, n'effectuez pas le virement et contactez-nous à {{email}}.</p>$newfaq$
)
where slug = 'paiement-securise';

update public.pages
set body_html = replace(
  body_html,
  $oldcgv$<p>Le paiement s'effectue par virement bancaire, sur le compte du Vendeur dont les coordonnées sont communiquées à l'écran, par e-mail et sur la facture proforma. Le paiement par carte bancaire n'est pas encore proposé.</p>$oldcgv$,
  $newcgv$<p>Le paiement s'effectue par virement bancaire sur le compte indiqué dans les instructions de commande. Ce compte peut être détenu par un gestionnaire mandaté par le Vendeur pour encaisser les sommes pour son compte ; le nom du bénéficiaire peut donc différer de « Art Éclat ». Les coordonnées sont communiquées à l'écran, par e-mail et sur la facture proforma. Elles peuvent être modifiées ; si elles changent avant le paiement, les nouvelles instructions sont envoyées par e-mail et affichées sur la page de commande. Le Client utilise les coordonnées les plus récentes. Le paiement par carte bancaire n'est pas encore proposé.</p>$newcgv$
)
where slug = 'cgv';

update public.faq
set answer_html = '<p>Le compte peut être au nom d''un gestionnaire mandaté par Art Éclat pour encaisser les paiements. Vérifiez le nom du bénéficiaire et l''IBAN dans les instructions les plus récentes de votre commande. Si votre banque signale une non-correspondance, n''effectuez pas le virement et contactez-nous à {{email}}.</p>'
where category = 'Commande et paiement'
  and question = 'Ma banque m''indique que le nom du bénéficiaire ne correspond pas.'
  and answer_html = '<p>N''envoyez pas le paiement et contactez-nous immédiatement au {{telephone}} ou à {{email}}. Le bénéficiaire exact est le titulaire du compte indiqué dans vos instructions de virement.</p>';
