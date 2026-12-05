import Link from "next/link";
import { AdminTitle, linkButton } from "@/components/admin/fields";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const date = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Paris",
      }).format(new Date(iso))
    : "—";

/** Newsletter (spec 16.5) : abonnés et preuve du consentement (double opt-in). */
export default async function AdminNewsletterPage({
  searchParams,
}: PageProps<"/admin/newsletter">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const supabase = await createClient();
  let query = supabase
    .from("newsletter_subscribers")
    .select("email, consent_at, confirmed_at, source, unsubscribed_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (q) query = query.ilike("email", `%${q.replace(/[%_\\]/g, "\\$&")}%`);
  const [{ data, error }, confirmed, pending, unsubscribed] = await Promise.all([
    query,
    supabase
      .from("newsletter_subscribers")
      .select("email", { count: "exact", head: true })
      .not("confirmed_at", "is", null)
      .is("unsubscribed_at", null),
    supabase
      .from("newsletter_subscribers")
      .select("email", { count: "exact", head: true })
      .is("confirmed_at", null)
      .is("unsubscribed_at", null),
    supabase
      .from("newsletter_subscribers")
      .select("email", { count: "exact", head: true })
      .not("unsubscribed_at", "is", null),
  ]);
  if (error) throw new Error(error.message);

  const status = (s: (typeof data)[number]) =>
    s.unsubscribed_at
      ? `Désinscrit le ${date(s.unsubscribed_at)}`
      : s.confirmed_at
        ? "Inscrit"
        : "En attente de confirmation";

  return (
    <section className="max-w-5xl space-y-6">
      <AdminTitle
        actions={
          <Link href="/admin/newsletter/export" className={linkButton} prefetch={false}>
            Exporter les inscrits (CSV)
          </Link>
        }
      >
        Newsletter
      </AdminTitle>
      <ul className="grid gap-4 sm:grid-cols-3">
        {[
          ["Inscrits confirmés", confirmed.count ?? 0],
          ["En attente de confirmation", pending.count ?? 0],
          ["Désinscrits", unsubscribed.count ?? 0],
        ].map(([label, n]) => (
          <li key={label} className="rounded-[6px] border border-border bg-white p-5">
            <span className="block text-3xl font-semibold">{n}</span>
            <span className="text-[14px] text-text-muted">{label}</span>
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-text-muted">
        L&apos;export contient, pour chaque inscrit confirmé, la date du consentement, celle de la
        confirmation par e-mail, l&apos;origine et l&apos;adresse IP : c&apos;est la preuve du
        consentement à conserver. Seuls les inscrits confirmés peuvent recevoir la newsletter. La
        dernière colonne donne le lien de désinscription personnel de chaque inscrit : insérez-le
        dans chaque lettre (champ de fusion de votre outil d&apos;envoi).
      </p>
      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Rechercher un e-mail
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
      <div className="overflow-x-auto rounded-[6px] border border-border bg-white">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-border text-[12px] uppercase tracking-[0.06em] text-text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">
                E-mail
              </th>
              <th scope="col" className="px-4 py-3">
                Statut
              </th>
              <th scope="col" className="px-4 py-3">
                Consentement
              </th>
              <th scope="col" className="px-4 py-3">
                Origine
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((s) => (
              <tr key={s.email} className="border-b border-border last:border-0">
                <td className="px-4 py-3">{s.email}</td>
                <td className="px-4 py-3">{status(s)}</td>
                <td className="px-4 py-3">{date(s.consent_at)}</td>
                <td className="px-4 py-3">{s.source ?? "—"}</td>
              </tr>
            ))}
            {data.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-text-muted">
                  Aucun abonné{q ? " pour cette recherche" : " pour le moment"}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
