import Link from "next/link";
import { AdminTitle, linkButton } from "@/components/admin/fields";
import { formatDate } from "@/lib/order/transfer";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

/** Pages de contenu et pages légales (spec 16.6, annexes 24). */
export default async function AdminPagesPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pages")
    .select("slug, title, kind, version, updated_at")
    .order("kind")
    .order("title");
  if (error) throw new Error(error.message);
  return (
    <section className="max-w-4xl space-y-6">
      <Link href="/admin/contenu" className="text-[14px] underline underline-offset-4">
        ← Contenu
      </Link>
      <AdminTitle
        actions={
          <Link href="/admin/contenu/pages/nouvelle" className={linkButton}>
            Nouvelle page
          </Link>
        }
      >
        Pages
      </AdminTitle>
      {data.length === 0 ? (
        <p className="text-text-muted">Aucune page pour l&apos;instant.</p>
      ) : (
        <ul className="divide-y divide-border rounded-[6px] border border-border bg-white">
          {data.map((p) => (
            <li
              key={p.slug}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[14px]"
            >
              <Link href={`/admin/contenu/pages/${p.slug}`} className="font-semibold underline">
                {p.title}
              </Link>
              <span className="text-[12px] text-text-muted">
                {p.kind === "legal" ? "Page légale" : "Contenu"} · /{p.slug} · version {p.version}{" "}
                du {formatDate(p.updated_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
