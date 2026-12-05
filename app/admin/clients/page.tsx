import Link from "next/link";
import { AdminTitle, linkButton } from "@/components/admin/fields";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const date = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" }).format(
        new Date(iso),
      )
    : "—";

/**
 * Clients (spec 16.5) : acheteurs et comptes, fusionnés par e-mail. Sans montant dépensé ni
 * classement (périmètre du propriétaire : pas de statistiques de ventes).
 */
export default async function AdminCustomersPage({ searchParams }: PageProps<"/admin/clients">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_customers", {
    p_search: q || undefined,
    p_limit: 200,
  });
  if (error) throw new Error(error.message);

  return (
    <section className="max-w-5xl space-y-6">
      <AdminTitle
        actions={
          <Link href="/admin/clients/export" className={linkButton} prefetch={false}>
            Exporter en CSV
          </Link>
        }
      >
        Clients
      </AdminTitle>
      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Rechercher (nom ou e-mail)
          <input
            name="q"
            defaultValue={q}
            className="h-10 w-72 rounded-[6px] border border-border bg-white px-3 text-[14px] font-normal"
          />
        </label>
        <button type="submit" className={linkButton}>
          Rechercher
        </button>
      </form>
      <p className="text-[14px] text-text-muted">
        {data.length} client{data.length > 1 ? "s" : ""}
        {data.length === 200 ? " (200 premiers : affinez la recherche)" : ""}.
      </p>
      <div className="overflow-x-auto rounded-[6px] border border-border bg-white">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-border text-[12px] uppercase tracking-[0.06em] text-text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">
                Client
              </th>
              <th scope="col" className="px-4 py-3">
                Commandes
              </th>
              <th scope="col" className="px-4 py-3">
                Dernière commande
              </th>
              <th scope="col" className="px-4 py-3">
                Compte
              </th>
              <th scope="col" className="px-4 py-3">
                Newsletter
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.email} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <span className="block font-semibold">
                    {[c.first_name, c.last_name].filter(Boolean).join(" ") || "—"}
                  </span>
                  <a
                    href={`mailto:${c.email}`}
                    className="text-text-muted underline-offset-4 hover:underline"
                  >
                    {c.email}
                  </a>
                </td>
                <td className="px-4 py-3">
                  {c.orders_count > 0 ? (
                    <Link
                      href={`/admin/commandes?q=${encodeURIComponent(c.email)}`}
                      className="underline underline-offset-4"
                    >
                      {c.orders_count}
                    </Link>
                  ) : (
                    0
                  )}
                </td>
                <td className="px-4 py-3">{date(c.last_order_at)}</td>
                <td className="px-4 py-3">
                  {c.has_account ? `Oui, depuis le ${date(c.account_created_at)}` : "Non"}
                </td>
                <td className="px-4 py-3">{c.newsletter ? "Inscrit" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
