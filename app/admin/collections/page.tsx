import Link from "next/link";
import { AdminTitle, linkButton } from "@/components/admin/fields";
import { CATEGORY_KIND_LABELS } from "@/lib/admin/data";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

/** Collections (spec 16.5), regroupées par type. */
export default async function AdminCollectionsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, kind, visible, rule, artwork_categories ( count )")
    .order("kind")
    .order("sort_order");
  if (error) throw new Error(error.message);
  const groups = Object.keys(CATEGORY_KIND_LABELS).map((kind) => ({
    kind,
    items: data.filter((c) => c.kind === kind),
  }));

  return (
    <section className="max-w-4xl space-y-6">
      <AdminTitle
        actions={
          <Link href="/admin/collections/nouvelle" className={linkButton}>
            Nouvelle collection
          </Link>
        }
      >
        Collections
      </AdminTitle>
      {groups
        .filter((g) => g.items.length)
        .map((g) => (
          <div key={g.kind} className="space-y-2">
            <h2 className="font-heading text-[14px] uppercase tracking-[0.08em]">
              {CATEGORY_KIND_LABELS[g.kind]} ({g.items.length})
            </h2>
            <ul className="divide-y divide-border rounded-[6px] border border-border bg-white">
              {g.items.map((c) => {
                const ruled = c.rule && Object.keys(c.rule as object).length > 0;
                return (
                  <li
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[14px]"
                  >
                    <Link href={`/admin/collections/${c.id}`} className="font-semibold underline">
                      {c.name}
                    </Link>
                    <span className="text-[12px] text-text-muted">
                      /{c.slug} ·{" "}
                      {ruled
                        ? "règle automatique"
                        : `${c.artwork_categories[0]?.count ?? 0} œuvre(s) reliée(s)`}
                      {!c.visible && " · masquée"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
    </section>
  );
}
