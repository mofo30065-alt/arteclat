import "server-only";

import { getCatalog, getCategories } from "./data";

export type ArtistCard = {
  slug: string;
  name: string;
  href: string;
  imagePath: string | null;
  available: number;
  order: number;
};

/**
 * Artistes présentés (11.1) : une collection « artiste » par artiste, dans l'ordre défini dans
 * l'admin, avec le nombre d'œuvres disponibles. Les artistes sans œuvre publiée sont masqués.
 */
export async function getArtistCards(): Promise<ArtistCard[]> {
  const [categories, catalog] = await Promise.all([getCategories(), getCatalog()]);
  const total = new Map<string, number>();
  const available = new Map<string, number>();
  for (const item of catalog) {
    total.set(item.artistId, (total.get(item.artistId) ?? 0) + 1);
    if (item.status === "available") {
      available.set(item.artistId, (available.get(item.artistId) ?? 0) + 1);
    }
  }
  return categories
    .filter((c) => c.kind === "artiste" && c.rule.artist_id && total.get(c.rule.artist_id))
    .map((c, order) => ({
      slug: c.slug,
      name: c.name,
      href: `/collections/${c.slug}`,
      imagePath: c.imagePath,
      available: available.get(c.rule.artist_id!) ?? 0,
      order,
    }));
}
