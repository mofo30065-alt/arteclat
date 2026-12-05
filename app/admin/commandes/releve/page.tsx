import Link from "next/link";
import { AdminTitle } from "@/components/admin/fields";
import { StatementImport } from "@/components/admin/StatementImport";

export const instant = false;

/** Import du relevé bancaire (spec 16.2) : rapprochement proposé, confirmé à la main. */
export default function AdminStatementPage() {
  return (
    <section className="max-w-4xl space-y-6">
      <Link href="/admin/commandes" className="text-[14px] underline underline-offset-4">
        ← Commandes
      </Link>
      <AdminTitle>Relevé bancaire</AdminTitle>
      <p className="text-[14px] text-text-muted">
        Exportez vos opérations au format CSV depuis l&apos;espace en ligne de votre banque, puis
        déposez le fichier ci-dessous. Chaque virement dont le libellé contient la référence de
        paiement (par exemple AE2600014) est rapproché de sa commande. Un même virement ne peut pas
        être enregistré deux fois.
      </p>
      <StatementImport />
    </section>
  );
}
