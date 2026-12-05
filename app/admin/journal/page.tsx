import Link from "next/link";
import { AdminTitle, linkButton } from "@/components/admin/fields";
import { AUDIT_ENTITY_LABELS, auditActionLabel, changedKeys } from "@/lib/admin/audit";
import { getAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const PAGE = 100;

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));

function entityHref(entity: string, id: string | null): string | null {
  if (!id) return null;
  if (entity === "orders") return `/admin/commandes/${id}`;
  if (entity === "artworks") return `/admin/oeuvres/${id}`;
  if (entity === "artists") return `/admin/artistes/${id}`;
  if (entity === "categories") return `/admin/collections/${id}`;
  if (entity === "pages") return `/admin/contenu/pages/${id}`;
  if (entity === "settings")
    return id === "bank" ? "/admin/parametres/banque" : "/admin/parametres";
  return null;
}

/** Journal des modifications (spec 16.8) : qui a changé quoi, quand. Lecture seule. */
export default async function AdminAuditPage({ searchParams }: PageProps<"/admin/journal">) {
  const sp = await searchParams;
  const entity = typeof sp.objet === "string" && AUDIT_ENTITY_LABELS[sp.objet] ? sp.objet : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  const admin = await getAdmin();
  let q = supabase
    .from("audit_log")
    .select("id, actor, action, entity, entity_id, before, after, ip, created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (entity) q = q.eq("entity", entity);
  const { data, error, count } = await q;
  if (error) throw new Error(error.message);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const href = (p: number) =>
    `/admin/journal?${new URLSearchParams({ ...(entity ? { objet: entity } : {}), page: String(p) })}`;

  return (
    <section className="max-w-6xl space-y-6">
      <AdminTitle>Journal des modifications</AdminTitle>
      <form className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Objet
          <select
            name="objet"
            defaultValue={entity}
            className="h-10 rounded-[6px] border border-border bg-white px-3 text-[14px] font-normal"
          >
            <option value="">Tout</option>
            {Object.entries(AUDIT_ENTITY_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={linkButton}>
          Filtrer
        </button>
      </form>
      <div className="overflow-x-auto rounded-[6px] border border-border bg-white">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-border text-[12px] uppercase tracking-[0.06em] text-text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">
                Date
              </th>
              <th scope="col" className="px-4 py-3">
                Par
              </th>
              <th scope="col" className="px-4 py-3">
                Action
              </th>
              <th scope="col" className="px-4 py-3">
                Objet
              </th>
              <th scope="col" className="px-4 py-3">
                Champs
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => {
              const entity = r.entity ?? "";
              const link = entityHref(entity, r.entity_id);
              const keys =
                entity === "settings" && r.entity_id === "bank"
                  ? ["IBAN, BIC, titulaire"]
                  : changedKeys(r.before, r.after);
              return (
                <tr key={r.id} className="border-b border-border align-top last:border-0">
                  <td className="whitespace-nowrap px-4 py-3">{dateTime(r.created_at)}</td>
                  <td className="px-4 py-3">
                    {!r.actor
                      ? "Automatique"
                      : r.actor === admin?.id
                        ? (admin.email ?? "Vous")
                        : "Administrateur"}
                    {r.ip ? <span className="block text-text-muted">IP {String(r.ip)}</span> : null}
                  </td>
                  <td
                    className={`px-4 py-3 ${r.action === "bank.update" ? "font-semibold text-error" : ""}`}
                  >
                    {auditActionLabel(r.action)}
                  </td>
                  <td className="px-4 py-3">
                    {AUDIT_ENTITY_LABELS[entity] ?? (entity || "—")}{" "}
                    {link ? (
                      <Link href={link} className="underline underline-offset-4">
                        ouvrir
                      </Link>
                    ) : r.entity_id ? (
                      <span className="text-text-muted">{r.entity_id.slice(0, 8)}</span>
                    ) : null}
                  </td>
                  <td className="max-w-[24rem] px-4 py-3 text-text-muted">
                    {keys.join(", ") || "—"}
                  </td>
                </tr>
              );
            })}
            {data.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-text-muted">
                  Aucune modification enregistrée.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-4 text-[14px]">
          {page > 1 && (
            <Link href={href(page - 1)} className="underline underline-offset-4">
              ← Plus récentes
            </Link>
          )}
          <span>
            Page {page} sur {pages}
          </span>
          {page < pages && (
            <Link href={href(page + 1)} className="underline underline-offset-4">
              Plus anciennes →
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
