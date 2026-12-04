import Link from "next/link";
import { ADMIN_STATUS, nowMs, TABS, tabCounts, type TabKey } from "@/lib/admin/orders";
import { formatPrice } from "@/lib/money";
import { formatDate } from "@/lib/order/transfer";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

function remaining(until: string, now: number) {
  const ms = new Date(until).getTime() - now;
  if (ms <= 0) return { label: "échue", urgent: true };
  const h = Math.floor(ms / 3_600_000);
  return { label: h >= 24 ? `${Math.floor(h / 24)} j ${h % 24} h` : `${h} h`, urgent: h < 24 };
}

/** Commandes et paiements (spec 16.3) : onglets, recherche, temps de réservation restant. */
export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/commandes">) {
  const sp = await searchParams;
  const tab = (TABS.find((t) => t.key === sp.onglet) ?? TABS[0]) as (typeof TABS)[number];
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select(
      "id, number, payment_reference, first_name, last_name, email, total_cents, amount_received_cents, status, reserved_until, created_at",
    )
    .order("created_at", { ascending: tab.key === "attente" || tab.key === "partiel" })
    .limit(200);
  if (q) {
    const like = `%${q.replace(/[%_,()]/g, "")}%`;
    query = query.or(
      `number.ilike.${like},payment_reference.ilike.${like},email.ilike.${like},last_name.ilike.${like}`,
    );
  } else {
    query = query.in("status", [...tab.statuses]);
  }
  const [{ data: orders, error }, counts] = await Promise.all([query, tabCounts()]);
  if (error) throw new Error(error.message);
  const now = nowMs();
  const awaiting = (s: string) => s === "pending_payment" || s === "payment_partial";

  return (
    <section className="space-y-6">
      <h1 className="font-heading text-2xl uppercase tracking-[0.06em]">Commandes</h1>
      <form className="flex max-w-xl gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Rechercher une commande
        </label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Numéro, référence de virement, e-mail ou nom"
          className="h-10 flex-1 rounded-[6px] border border-border bg-white px-3 text-[14px]"
        />
        <button className="h-10 rounded-[6px] bg-btn-bg px-4 text-[13px] font-semibold text-btn-text">
          Rechercher
        </button>
      </form>
      <nav aria-label="Statuts">
        <ul className="flex flex-wrap gap-2 text-[14px]">
          {TABS.map((t) => (
            <li key={t.key}>
              <Link
                href={`/admin/commandes?onglet=${t.key satisfies TabKey}`}
                aria-current={!q && t.key === tab.key ? "page" : undefined}
                className={`inline-block rounded-full border px-3 py-1.5 ${
                  !q && t.key === tab.key
                    ? "border-text bg-text text-white"
                    : "border-border bg-white"
                }`}
              >
                {t.label} ({counts[t.key] ?? 0})
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {orders.length === 0 ? (
        <p className="text-text-muted">Aucune commande.</p>
      ) : (
        <div className="overflow-x-auto rounded-[6px] border border-border bg-white">
          <table className="w-full text-left text-[14px]">
            <caption className="sr-only">{q ? `Résultats pour « ${q} »` : tab.label}</caption>
            <thead className="border-b border-border bg-bg text-[12px] uppercase tracking-[0.06em]">
              <tr>
                <th className="px-3 py-2">Référence</th>
                <th className="px-3 py-2">Client</th>
                <th className="px-3 py-2 text-right">Montant attendu</th>
                <th className="px-3 py-2">Commandée le</th>
                <th className="px-3 py-2">Réservation</th>
                <th className="px-3 py-2">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((o) => {
                const r = awaiting(o.status) ? remaining(o.reserved_until, now) : null;
                return (
                  <tr key={o.id}>
                    <td className="px-3 py-2">
                      <Link href={`/admin/commandes/${o.id}`} className="font-semibold underline">
                        {o.number}
                      </Link>
                      <div className="font-mono text-[12px] text-text-muted">
                        {o.payment_reference}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      {o.first_name} {o.last_name}
                      <div className="text-[12px] text-text-muted">{o.email}</div>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {formatPrice(o.total_cents - o.amount_received_cents)}
                    </td>
                    <td className="px-3 py-2">{formatDate(o.created_at)}</td>
                    <td className="px-3 py-2">
                      {r && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${
                            r.urgent ? "bg-warning/25" : "bg-bg"
                          }`}
                        >
                          {r.label}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">{ADMIN_STATUS[o.status] ?? o.status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
