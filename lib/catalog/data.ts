import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { CatalogImage, CatalogItem, CategoryRule, CollectionCategory } from "./collection";
import { familyOfCatalogue, type Kind, type Orientation, type Size } from "./filters";

/**
 * Lecture du catalogue public, mise en cache et invalidée par `revalidateTag("artworks")`
 * (commande, paiement, modification dans l'admin) et `revalidateTag("categories")`.
 * Environ 900 œuvres : tout le catalogue tient en mémoire, filtres et tri se font ensuite en
 * TypeScript (compteurs de facettes exacts, aucune requête par combinaison de filtres).
 */

const CHUNK = 1000;

type ImageRow = {
  path: string;
  width: number | null;
  height: number | null;
  alt: string | null;
  position: number;
  is_in_situ: boolean;
};

function toImage(row: ImageRow | undefined, fallbackAlt: string): CatalogImage | null {
  if (!row?.width || !row.height) return null;
  return { path: row.path, width: row.width, height: row.height, alt: row.alt || fallbackAlt };
}

export async function getCategories(): Promise<CollectionCategory[]> {
  "use cache";
  cacheTag("categories");
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("categories")
    .select("id, slug, kind, name, heading, subheading, eyebrow, intro_html, image_path, rule")
    .order("sort_order");
  if (error) throw new Error(`Lecture des collections impossible : ${error.message}`);
  return data.map((c) => ({
    id: c.id,
    slug: c.slug,
    kind: c.kind,
    name: c.name,
    heading: c.heading,
    subheading: c.subheading,
    eyebrow: c.eyebrow,
    introHtml: c.intro_html,
    imagePath: c.image_path,
    rule: (c.rule ?? {}) as CategoryRule,
  }));
}

export async function getCategory(slug: string): Promise<CollectionCategory | null> {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}

export async function getCatalog(): Promise<CatalogItem[]> {
  "use cache";
  cacheTag("artworks");
  cacheLife("minutes");

  const supabase = createPublicClient();
  const [categories, rows] = await Promise.all([
    getCategories(),
    (async () => {
      const all = [];
      for (let from = 0; ; from += CHUNK) {
        const { data, error } = await supabase
          .from("artworks")
          .select(
            `id, slug, title, artist_id, catalogue_id, kind, type_label, width_cm, height_cm,
             format, orientation, price_cents, compare_at_cents, status, published_at,
             artists ( name, slug ),
             artwork_images ( path, width, height, alt, position, is_in_situ ),
             artwork_categories ( category_id, position ),
             artwork_variants ( enabled )`,
          )
          .in("status", ["available", "reserved", "sold"])
          .order("id")
          .range(from, from + CHUNK - 1);
        if (error) throw new Error(`Lecture du catalogue impossible : ${error.message}`);
        all.push(...data);
        if (data.length < CHUNK) break;
      }
      return all;
    })(),
  ]);

  const catalogueSlug = new Map(
    categories.filter((c) => c.kind === "catalogue").map((c) => [c.id, c.slug]),
  );
  const themeSlug = new Map(
    categories.filter((c) => c.kind === "theme").map((c) => [c.id, c.slug]),
  );
  const now = Date.now();

  const items: CatalogItem[] = [];
  for (const a of rows) {
    const publishedAt = a.published_at ? Date.parse(a.published_at) : NaN;
    if (!(publishedAt <= now)) continue; // brouillon ou publication programmée
    const images = [...a.artwork_images].sort((x, y) => x.position - y.position);
    const first = images[0];
    // 2e photo au survol (6.7) : de préférence la mise en situation.
    const second = images.find((i) => i !== first && i.is_in_situ) ?? images[1];
    const links: Record<string, number> = {};
    for (const l of a.artwork_categories) links[l.category_id] = l.position;
    const status = a.status as CatalogItem["status"];

    items.push({
      id: a.id,
      slug: a.slug,
      title: a.title,
      artist: a.artists?.slug ?? "",
      artistName: a.artists?.name ?? "",
      artistId: a.artist_id,
      catalogueId: a.catalogue_id,
      family: familyOfCatalogue(catalogueSlug.get(a.catalogue_id)),
      size: a.format as Size | null,
      orientation: a.orientation as Orientation | null,
      kind: a.kind as Kind,
      styles: a.artwork_categories
        .map((l) => themeSlug.get(l.category_id))
        .filter((s): s is string => !!s),
      typeLabel: a.type_label,
      widthCm: a.width_cm,
      heightCm: a.height_cm,
      area: a.width_cm && a.height_cm ? a.width_cm * a.height_cm : null,
      priceCents: a.price_cents,
      compareAtCents: a.compare_at_cents,
      hasVariants: a.artwork_variants.some((v) => v.enabled),
      status,
      sold: status === "sold",
      publishedAt,
      position: 0,
      image: toImage(first, a.title),
      image2: toImage(second, a.title),
      links,
    });
  }
  return items;
}

/** id → slug des 5 catalogues (règles de prix limitées à un catalogue). */
export async function getCatalogueSlugs(): Promise<Map<string, string>> {
  const categories = await getCategories();
  return new Map(categories.filter((c) => c.kind === "catalogue").map((c) => [c.id, c.slug]));
}
