"use client";

import { useRef } from "react";
import { IconClose } from "@/components/ui/icons";

/**
 * « Comment ça marche ? » (spec 12.4) : résumé de la page 24.2 dans une fenêtre modale.
 * `<dialog>` natif : focus piégé, Échap pour fermer, focus rendu au lien d'origine.
 */
export function HowItWorks({
  reservationDays,
  holder,
  shippingDelay,
  withdrawalDays,
  cardSoon,
}: {
  reservationDays: number;
  holder: string;
  shippingDelay: string;
  withdrawalDays: number;
  cardSoon: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const steps: [string, string][] = [
    [
      "Vous commandez, l'œuvre est réservée à votre nom",
      `Dès la validation, l'œuvre est retirée de la vente et réservée pour vous pendant ${reservationDays} jours.`,
    ],
    [
      "Vous recevez nos coordonnées bancaires",
      "À l'écran et par e-mail, avec une facture proforma : bénéficiaire, IBAN, BIC, montant exact et une référence unique à indiquer dans le motif.",
    ],
    [
      "Vous faites le virement depuis votre banque",
      `Le bénéficiaire peut être un gestionnaire mandaté par Art Éclat pour encaisser les paiements. Recopiez exactement « ${holder} » : votre banque vérifiera la correspondance avec l'IBAN. Astuce : le virement instantané est gratuit et nous parvient en quelques secondes.`,
    ],
    [
      "Nous confirmons la réception et préparons votre œuvre",
      `Vous recevez un e-mail avec votre facture. L'œuvre est emballée avec soin et expédiée sous ${shippingDelay}, assurée.`,
    ],
    ["Vous recevez votre œuvre", "Vous suivez la livraison avec le numéro de suivi."],
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="whitespace-nowrap underline underline-offset-4 hover:opacity-75"
      >
        Comment ça marche ?
      </button>
      <dialog
        ref={ref}
        aria-labelledby="comment-ca-marche"
        className="m-auto max-h-[90dvh] w-[min(640px,calc(100vw-2rem))] overflow-y-auto rounded-[8px] bg-bg-alt p-0 text-text backdrop:bg-black/40"
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.close();
        }}
      >
        <div className="p-6 sm:p-8">
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 id="comment-ca-marche" className="font-heading text-lg uppercase tracking-[0.06em]">
              Payer votre œuvre par virement bancaire
            </h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Fermer"
              className="-m-2 p-2 hover:text-text-muted"
            >
              <IconClose />
            </button>
          </div>
          <p className="mb-5 text-[15px] text-text-muted">
            Simple et gratuit. Voici exactement comment cela se passe.
          </p>
          <ol className="space-y-4">
            {steps.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-btn-bg text-[14px] font-semibold text-btn-text"
                >
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-[14px] text-text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-6 space-y-2 border-t border-border pt-5 text-[14px]">
            <p>
              <strong>Et si je ne fais pas le virement ?</strong> Rien n&apos;est prélevé. Nous vous
              envoyons un rappel, puis la réservation expire automatiquement après {reservationDays}{" "}
              jours et l&apos;œuvre est remise en vente.
            </p>
            <p>
              <strong>Vos droits restent les mêmes :</strong> {withdrawalDays} jours après réception
              pour changer d&apos;avis, en ligne via « Renoncer au contrat ici ».
            </p>
            <p>
              <strong>Votre sécurité :</strong> les coordonnées peuvent être modifiées. Si elles
              changent avant votre paiement, nous vous enverrons les nouvelles instructions par
              e-mail et mettrons à jour votre page de commande. Utilisez toujours les coordonnées
              les plus récentes.
            </p>
            {cardSoon && (
              <p className="text-text-muted">
                Le paiement par carte bancaire ou prépayée sera bientôt disponible.
              </p>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
