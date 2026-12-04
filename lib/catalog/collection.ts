/**
 * Appartenance d'une œuvre à une collection (spec 9.1). Module pur.
 * Une œuvre appartient à une collection si elle y est reliée (artwork_categories : catalogue
 * secondaire, formats, thèmes, sélections manuelles) ou si elle respecte la règle de la collection.
 */
import type { Family, Kind, Orientation, Size, SortableRow } from "./filters";

export type CategoryKind = "catalogue" | "theme" | "format" | "prix" | "artiste" | "selection";

export type CategoryRule = {
  all?: boolean;
  newest?: number;
  min_price_cents?: number;
  max_price_cents?: number;
  catalogue?: string;
  format?: string;
  artist_id?: string;
  tags?: string[];
};

export type CollectionCategory = {
  id: string;
  slug: string;
  kind: CategoryKind;
  name: string;
  heading: string | null;
  subheading: string | null;
  eyebrow: string | null;
  introHtml: string | null;
  imagePath: string | null;
  rule: CategoryRule;
};

export type CatalogImage = { path: string; width: number; height: number; alt: string };

export type CatalogItem = SortableRow & {
  id: string;
  title: string;
  artistName: string;
  artistId: string;
  catalogueId: string;
  typeLabel: string | null;
  widthCm: number | null;
  heightCm: number | null;
  compareAtCents: number | null;
  /** Vendue en plusieurs formats de tirage : le prix affiché est « à partir de » (D14). */
  hasVariants: boolean;
  image: CatalogImage | null;
  image2: CatalogImage | null;
  /** Collections reliées : id → position manuelle. */
  links: Record<string, number>;
};

export type { Family, Kind, Orientation, Size };

function ruleMatches(cat: CollectionCategory, item: CatalogItem, catalogueSlug: string | null) {
  const r = cat.rule;
  if (cat.kind === "catalogue") return item.catalogueId === cat.id;
  if (r.all) return true;
  if (r.artist_id) return item.artistId === r.artist_id;
  if (r.format) return item.size === r.format;
  if (r.min_price_cents !== undefined || r.max_price_cents !== undefined) {
    if (r.catalogue && r.catalogue !== catalogueSlug) return false;
    if (r.min_price_cents !== undefined && item.priceCents < r.min_price_cents) return false;
    if (r.max_price_cents !== undefined && item.priceCents > r.max_price_cents) return false;
    return true;
  }
  return false;
}

/** Nouveautés : les N derniers ajouts disponibles, du plus récent au plus ancien (9.1, 8.5). */
export function newestAvailable<T extends CatalogItem>(catalog: T[], n: number): T[] {
  return catalog
    .filter((i) => i.status === "available")
    .sort((a, b) => b.publishedAt - a.publishedAt || a.slug.localeCompare(b.slug))
    .slice(0, n);
}

/**
 * Œuvres d'une collection, avec leur position manuelle.
 * `catalogueSlugById` : id → slug des 5 catalogues (règles de prix limitées à un catalogue).
 */
export function collectionItems(
  cat: CollectionCategory,
  catalog: CatalogItem[],
  catalogueSlugById: Map<string, string>,
): CatalogItem[] {
  if (cat.rule.newest) {
    return newestAvailable(catalog, cat.rule.newest).map((i, n) => ({
      ...i,
      position: i.links[cat.id] ?? n,
    }));
  }
  const out: CatalogItem[] = [];
  for (const item of catalog) {
    const linked = cat.id in item.links;
    if (linked || ruleMatches(cat, item, catalogueSlugById.get(item.catalogueId) ?? null)) {
      out.push({ ...item, position: item.links[cat.id] ?? 0 });
    }
  }
  return out;
}

/** Titre H1 de la collection. */
export function collectionTitle(cat: Pick<CollectionCategory, "heading" | "name">): string {
  return cat.heading?.trim() || cat.name;
}
