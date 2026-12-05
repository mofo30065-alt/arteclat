import Link from "next/link";
import { AdminTitle, linkButton } from "@/components/admin/fields";
import { ARTWORK_STATUS_LABELS } from "@/lib/admin/catalog";
import { adminReferences } from "@/lib/admin/data";
import { formatPrice } from "@/lib/money";
import { artworkImageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const PER_PAGE = 50;

/** Œuvres (spec 16.2) : vignette, artiste, titre, catalogue, prix, statut ; filtres et recherche. */
export default async function AdminArtworksPage({ searchParams }: PageProps<"/admin/oeuvres">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");
  const q = one(sp.q);
  const status = one(sp.statut);
  const catalogue = one(sp.catalogue);
  const artist = one(sp.artiste);
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const supabase = await createClient();
  let query = supabase
    .from("artworks")
    .select(
      "id, slug, title, price_cents, status, kind, stock, reserved_until, artists ( name ), categories!artworks_catalogue_id_fkey ( name ), artwork_images ( path, position )",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "artwork_images" })
    .limit(1, { referencedTable: "artwork_images" })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (q) {
    const like = `%${q.replace(/[%_,()]/g, "")}%`;
    query = query.or(`title.ilike.${like},slug.ilike.${like},reference.ilike.${like}`);
  }
  if (status) query = query.eq("status", status as "available");
  if (catalogue) query = query.eq("catalogue_id", catalogue);
  if (artist) query = query.eq("artist_id", artist);

  const [{ data, count, error }, refs] = await Promise.all([query, adminReferences()]);
  if (error) throw new Error(error.message);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PER_PAGE));
  const qs = (p: number) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (status) s.set("statut", status);
    if (catalogue) s.set("catalogue", catalogue);
    if (artist) s.set("artiste", artist);
    if (p > 1) s.set("page", String(p));
    return s.size ? `?${s}` : "";
  };
  const select = "h-10 rounded-[6px] border border-border bg-white px-2 text-[14px]";

  return (
    <section className="space-y-6">
      <AdminTitle
        actions={
          <Link href="/admin/oeuvres/nouvelle" className={linkButton}>
            Nouvelle œuvre
          </Link>
        }
      >
        Œuvres
      </AdminTitle>
      <form role="search" className="flex flex-wrap items-end gap-2">
        <label className="flex flex-1 flex-col gap-1 text-[13px] font-semibold">
          Rechercher
          <input
            name="q"
            defaultValue={q}
            placeholder="Titre, adresse ou référence"
            className="h-10 min-w-[220px] rounded-[6px] border border-border bg-white px-3 text-[14px] font-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Statut
          <select name="statut" defaultValue={status} className={select}>
            <option value="">Tous</option>
            {Object.entries(ARTWORK_STATUS_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Catalogue
          <select name="catalogue" defaultValue={catalogue} className={select}>
            <option value="">Tous</option>
            {refs.catalogues.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Artiste
          <select name="artiste" defaultValue={artist} className={`${select} max-w-[200px]`}>
            <option value="">Tous</option>
            {refs.artists.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <button className="h-10 rounded-[6px] bg-btn-bg px-4 text-[13px] font-semibold text-btn-text">
          Filtrer
        </button>
      </form>
      <p className="text-[13px] text-text-muted">
        {count ?? 0} œuvre{(count ?? 0) > 1 ? "s" : ""}
      </p>
      <div className="overflow-x-auto rounded-[6px] border border-border bg-white">
        <table className="w-full text-left text-[14px]">
          <caption className="sr-only">Liste des œuvres</caption>
          <thead className="border-b border-border bg-bg text-[12px] uppercase tracking-[0.06em]">
            <tr>
              <th className="px-3 py-2">
                <span className="sr-only">Photo</span>
              </th>
              <th className="px-3 py-2">Œuvre</th>
              <th className="px-3 py-2">Catalogue</th>
              <th className="px-3 py-2 text-right">Prix</th>
              <th className="px-3 py-2">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((a) => {
              const img = a.artwork_images[0];
              return (
                <tr key={a.id}>
                  <td className="w-16 px-3 py-2">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element -- vignette admin
                      <img
                        src={artworkImageUrl(img.path)}
                        alt=""
                        loading="lazy"
                        className="h-12 w-12 rounded-[4px] bg-bg object-contain"
                      />
                    ) : (
                      <span className="block h-12 w-12 rounded-[4px] bg-bg" />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <Link href={`/admin/oeuvres/${a.id}`} className="font-semibold underline">
                      {a.title}
                    </Link>
                    <div className="text-[12px] text-text-muted">{a.artists?.name}</div>
                  </td>
                  <td className="px-3 py-2">{a.categories?.name}</td>
                  <td className="px-3 py-2 text-right">{formatPrice(a.price_cents)}</td>
                  <td className="px-3 py-2">
                    {ARTWORK_STATUS_LABELS[a.status] ?? a.status}
                    {a.kind === "edition" && (
                      <div className="text-[12px] text-text-muted">Stock : {a.stock}</div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-4 text-[14px]">
          {page > 1 && <Link href={`/admin/oeuvres${qs(page - 1)}`}>← Précédente</Link>}
          <span>
            Page {page} sur {pages}
          </span>
          {page < pages && <Link href={`/admin/oeuvres${qs(page + 1)}`}>Suivante →</Link>}
        </nav>
      )}
    </section>
  );
}
