import { getPublicSettings } from "@/lib/site/data";
import { groupIban } from "@/lib/order/transfer";

/** Rappel permanent des coordonnées bancaires officielles (spec 13.5, 15) : anti-fraude. */
export default async function BankDetailsPage() {
  const s = await getPublicSettings();
  const b = s.bank;
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-heading text-[24px] uppercase tracking-[0.06em]">
        Coordonnées bancaires d&apos;Art Éclat
      </h1>
      <p className="text-[16px]">
        Voici nos seules coordonnées bancaires. <strong>Elles ne changent jamais</strong> : nous ne
        vous demanderons jamais, par e-mail, SMS ou téléphone, de payer sur un autre compte. En cas
        de doute sur un message, comparez avec cette page ou appelez-nous au {s.company.phone}.
      </p>
      {b.is_demo && (
        <p
          role="note"
          className="rounded-[6px] border-2 border-warning bg-warning/10 p-4 font-semibold"
        >
          Coordonnées de démonstration : n&apos;effectuez aucun virement.
        </p>
      )}
      <dl className="divide-y divide-border rounded-[8px] border-2 border-text bg-white px-5 text-[15px]">
        {[
          ["Bénéficiaire (titulaire du compte)", b.account_holder, false],
          ["IBAN", groupIban(b.iban), true],
          ["BIC", b.bic, true],
          ["Banque", b.bank_name, false],
        ].map(([label, value, mono]) => (
          <div key={String(label)} className="py-3.5">
            <dt className="text-[13px] text-text-muted">{label}</dt>
            <dd className={`mt-0.5 break-all ${mono ? "font-mono tracking-[0.04em]" : ""}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-[14px] text-text-muted">
        Pour payer une commande, utilisez toujours la référence indiquée sur la page de la commande.
      </p>
    </div>
  );
}
