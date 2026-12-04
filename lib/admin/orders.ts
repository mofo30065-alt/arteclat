import "server-only";

import { createClient } from "@/lib/supabase/server";

/** Onglets des commandes (spec 16.3). */
export const TABS = [
  { key: "attente", label: "En attente de virement", statuses: ["pending_payment"] },
  { key: "partiel", label: "Paiement partiel", statuses: ["payment_partial"] },
  { key: "a-preparer", label: "Payées à préparer", statuses: ["paid", "preparing"] },
  { key: "expediees", label: "Expédiées", statuses: ["shipped"] },
  { key: "livrees", label: "Livrées", statuses: ["delivered"] },
  { key: "annulees", label: "Annulées", statuses: ["cancelled", "refunded"] },
  { key: "retractations", label: "Rétractations", statuses: ["withdrawal_requested"] },
] as const;

export type TabKey = (typeof TABS)[number]["key"];

export const ADMIN_STATUS: Record<string, string> = {
  pending_payment: "En attente de virement",
  payment_partial: "Paiement partiel",
  paid: "Payée",
  preparing: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
  withdrawal_requested: "Rétractation demandée",
  refunded: "Remboursée",
};

/** Nombre de commandes par onglet (pas de montant : D24 / périmètre admin). */
export async function tabCounts(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("orders").select("status");
  if (error) throw new Error(error.message);
  const counts: Record<string, number> = {};
  for (const t of TABS) {
    counts[t.key] = data.filter((o) => (t.statuses as readonly string[]).includes(o.status)).length;
  }
  return counts;
}

/** Heure courante, lue après les données (page dynamique, jamais mise en cache). */
export function nowMs(): number {
  return Date.now();
}
