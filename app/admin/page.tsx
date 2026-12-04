import Link from "next/link";
import { nowMs } from "@/lib/admin/orders";
import { createClient } from "@/lib/supabase/server";

// Chaque page admin dépend de la session (contrôle dans le layout) : rendu bloquant assumé.
export const instant = false;

/**
 * Tableau de bord (spec 16.1, périmètre du propriétaire) : les commandes à traiter, sans
 * statistique de ventes. Visites et coordonnées bancaires : phase 9.
 */
export default async function AdminHome() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("orders").select("status, reserved_until");
  if (error) throw new Error(error.message);
  const soon = nowMs() + 24 * 3_600_000;
  const awaiting = data.filter(
    (o) => o.status === "pending_payment" || o.status === "payment_partial",
  );
  const tiles = [
    {
      href: "/admin/commandes?onglet=attente",
      label: "En attente de virement",
      n: awaiting.length,
    },
    {
      href: "/admin/commandes?onglet=attente",
      label: "Réservations qui expirent sous 24 h",
      n: awaiting.filter((o) => new Date(o.reserved_until).getTime() < soon).length,
      urgent: true,
    },
    {
      href: "/admin/commandes?onglet=a-preparer",
      label: "À expédier",
      n: data.filter((o) => o.status === "paid" || o.status === "preparing").length,
    },
    {
      href: "/admin/commandes?onglet=retractations",
      label: "Rétractations à traiter",
      n: data.filter((o) => o.status === "withdrawal_requested").length,
      urgent: true,
    },
  ];
  return (
    <section className="max-w-4xl space-y-6">
      <h1 className="font-heading text-2xl uppercase tracking-[0.06em]">À traiter</h1>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link
              href={t.href}
              className={`block h-full rounded-[6px] border bg-white p-5 hover:border-text ${
                t.urgent && t.n > 0 ? "border-warning" : "border-border"
              }`}
            >
              <span className="block text-3xl font-semibold">{t.n}</span>
              <span className="text-[14px] text-text-muted">{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-[14px] text-text-muted">
        Visites du site et coordonnées bancaires : prochaine étape (phase 9).
      </p>
    </section>
  );
}
