import Link from "next/link";
import { AdminTitle, linkButton } from "@/components/admin/fields";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

/** Artistes (spec 16.4). */
export default async function AdminArtistsPage({ searchParams }: PageProps<"/admin/artistes">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const supabase = await createClient();
  let query = supabase
    .from("artists")
    .select("id, name, slug, featured, sort_order, photo_path, artworks ( count )")
    .order("sort_order")
    .order("name");
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (
    <section className="max-w-4xl space-y-6">
      <AdminTitle
        actions={
          <Link href="/admin/artistes/nouveau" className={linkButton}>
            Nouvel artiste
          </Link>
        }
      >
        Artistes
      </AdminTitle>
      <form role="search" className="flex max-w-md gap-2">
        <label htmlFor="q" className="sr-only">
          Rechercher un artiste
        </label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Nom de l'artiste"
          className="h-10 flex-1 rounded-[6px] border border-border bg-white px-3 text-[14px]"
        />
        <button className="h-10 rounded-[6px] bg-btn-bg px-4 text-[13px] font-semibold text-btn-text">
          Rechercher
        </button>
      </form>
      <div className="overflow-x-auto rounded-[6px] border border-border bg-white">
        <table className="w-full text-left text-[14px]">
          <caption className="sr-only">Liste des artistes</caption>
          <thead className="border-b border-border bg-bg text-[12px] uppercase tracking-[0.06em]">
            <tr>
              <th className="px-3 py-2">Artiste</th>
              <th className="px-3 py-2 text-right">Œuvres</th>
              <th className="px-3 py-2">Photo</th>
              <th className="px-3 py-2">Mis en avant</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((a) => (
              <tr key={a.id}>
                <td className="px-3 py-2">
                  <Link href={`/admin/artistes/${a.id}`} className="font-semibold underline">
                    {a.name}
                  </Link>
                </td>
                <td className="px-3 py-2 text-right">{a.artworks[0]?.count ?? 0}</td>
                <td className="px-3 py-2">{a.photo_path ? "Oui" : "—"}</td>
                <td className="px-3 py-2">{a.featured ? "Oui" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
