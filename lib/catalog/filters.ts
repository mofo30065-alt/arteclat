/**
 * Filtres, tri et pagination des collections (spec 9.2, 9.3). Module pur, partagé entre le
 * serveur (rendu de la grille) et le navigateur (compteur en direct du tiroir de filtres).
 *
 * Paramètres d'URL (partageables) :
 *   stock=tout            affiche aussi les œuvres vendues (« En stock uniquement » désactivé)
 *   prix=500-1500         bornes en euros (« 500- » ou « -1500 » acceptés)
 *   famille=tableau,photo · taille=grand · artiste=<slug> · style=<slug>
 *   orientation=portrait · type=unique|edition · tri=<tri> · page=2
 */

export const FAMILIES = [
  { value: "tableau", label: "Tableau", catalogue: "tableaux-contemporains" },
  { value: "edition", label: "Édition d'art", catalogue: "editions-art" },
  { value: "dessin", label: "Dessin", catalogue: "dessin-sur-papier" },
  { value: "sculpture", label: "Sculpture", catalogue: "sculpture" },
  { value: "photo", label: "Photographie", catalogue: "photo" },
] as const;
export type Family = (typeof FAMILIES)[number]["value"];

export const SIZES = [
  { value: "petit", label: "Petit format" },
  { value: "moyen", label: "Moyen format" },
  { value: "grand", label: "Grand format" },
  { value: "tres-grand", label: "Très grand format" },
] as const;
export type Size = (typeof SIZES)[number]["value"];

export const ORIENTATIONS = [
  { value: "portrait", label: "Portrait" },
  { value: "paysage", label: "Paysage" },
  { value: "carre", label: "Carré" },
] as const;
export type Orientation = (typeof ORIENTATIONS)[number]["value"];

export const KINDS = [
  { value: "unique", label: "Pièce unique" },
  { value: "edition", label: "Édition limitée" },
] as const;
export type Kind = (typeof KINDS)[number]["value"];

export const SORTS = [
  { value: "pertinence", label: "Pertinence" },
  { value: "nouveautes", label: "Nouveautés" },
  { value: "prix-croissant", label: "Prix croissant" },
  { value: "prix-decroissant", label: "Prix décroissant" },
  { value: "dimensions", label: "Dimensions" },
] as const;
export type Sort = (typeof SORTS)[number]["value"];

export const PAGE_SIZE = 48;

export function familyOfCatalogue(slug: string | null | undefined): Family | null {
  return FAMILIES.find((f) => f.catalogue === slug)?.value ?? null;
}

/** Données d'une œuvre utiles au filtrage (sans texte ni image). */
export type FacetRow = {
  priceCents: number;
  family: Family | null;
  size: Size | null;
  orientation: Orientation | null;
  kind: Kind;
  artist: string; // slug
  styles: string[]; // slugs des collections « thème »
  sold: boolean;
};

export type Filters = {
  /** « En stock uniquement » (activé par défaut) : masque les œuvres vendues. */
  inStock: boolean;
  /** Bornes de prix en euros. */
  priceMin: number | null;
  priceMax: number | null;
  family: Family[];
  size: Size[];
  artist: string[];
  style: string[];
  orientation: Orientation[];
  kind: Kind[];
};

export type ListFacet = "family" | "size" | "artist" | "style" | "orientation" | "kind";
export const LIST_FACETS: ListFacet[] = [
  "family",
  "size",
  "artist",
  "style",
  "orientation",
  "kind",
];

export const DEFAULT_FILTERS: Filters = {
  inStock: true,
  priceMin: null,
  priceMax: null,
  family: [],
  size: [],
  artist: [],
  style: [],
  orientation: [],
  kind: [],
};

export type CollectionQuery = { filters: Filters; sort: Sort; page: number };

// ---------------------------------------------------------------------------
// Filtrage
// ---------------------------------------------------------------------------

/** Vrai si l'œuvre passe les filtres ; `ignore` exclut une facette (compteurs de cette facette). */
export function matches(row: FacetRow, f: Filters, ignore?: ListFacet | "price"): boolean {
  if (f.inStock && row.sold) return false;
  if (ignore !== "price") {
    if (f.priceMin !== null && row.priceCents < f.priceMin * 100) return false;
    if (f.priceMax !== null && row.priceCents > f.priceMax * 100) return false;
  }
  if (ignore !== "family" && f.family.length && !(row.family && f.family.includes(row.family)))
    return false;
  if (ignore !== "size" && f.size.length && !(row.size && f.size.includes(row.size))) return false;
  if (ignore !== "artist" && f.artist.length && !f.artist.includes(row.artist)) return false;
  if (ignore !== "style" && f.style.length && !row.styles.some((s) => f.style.includes(s)))
    return false;
  if (
    ignore !== "orientation" &&
    f.orientation.length &&
    !(row.orientation && f.orientation.includes(row.orientation))
  )
    return false;
  if (ignore !== "kind" && f.kind.length && !f.kind.includes(row.kind)) return false;
  return true;
}

export function applyFilters<T extends FacetRow>(rows: T[], f: Filters): T[] {
  return rows.filter((r) => matches(r, f));
}

/**
 * Compteurs par valeur de facette. Chaque facette est comptée avec les autres filtres appliqués
 * mais pas le sien : cocher « Grand format » n'efface pas « Moyen format » de la liste.
 */
export function facetCounts(rows: FacetRow[], f: Filters): Record<ListFacet, Map<string, number>> {
  const counts = Object.fromEntries(
    LIST_FACETS.map((k) => [k, new Map<string, number>()]),
  ) as Record<ListFacet, Map<string, number>>;
  const add = (k: ListFacet, v: string | null) => {
    if (v) counts[k].set(v, (counts[k].get(v) ?? 0) + 1);
  };
  for (const r of rows) {
    if (matches(r, f, "family")) add("family", r.family);
    if (matches(r, f, "size")) add("size", r.size);
    if (matches(r, f, "artist")) add("artist", r.artist);
    if (matches(r, f, "style")) for (const s of r.styles) add("style", s);
    if (matches(r, f, "orientation")) add("orientation", r.orientation);
    if (matches(r, f, "kind")) add("kind", r.kind);
  }
  return counts;
}

/** Bornes du curseur de prix (euros entiers), calculées sur toute la collection. */
export function priceBounds(rows: FacetRow[]): { min: number; max: number } {
  if (!rows.length) return { min: 0, max: 0 };
  let min = Infinity;
  let max = 0;
  for (const r of rows) {
    min = Math.min(min, r.priceCents);
    max = Math.max(max, r.priceCents);
  }
  return { min: Math.floor(min / 100), max: Math.ceil(max / 100) };
}

export function activeFilterCount(f: Filters): number {
  return (
    (f.inStock ? 0 : 1) +
    (f.priceMin !== null || f.priceMax !== null ? 1 : 0) +
    LIST_FACETS.reduce((n, k) => n + f[k].length, 0)
  );
}

// ---------------------------------------------------------------------------
// Tri et pagination
// ---------------------------------------------------------------------------

export type SortableRow = FacetRow & {
  slug: string;
  status: "available" | "reserved" | "sold";
  publishedAt: number;
  area: number | null;
  /** Ordre manuel dans la collection (artwork_categories.position), sinon 0. */
  position: number;
};

const statusRank = { available: 0, reserved: 1, sold: 2 } as const;

export function sortRows<T extends SortableRow>(rows: T[], sort: Sort): T[] {
  const bySlug = (a: T, b: T) => a.slug.localeCompare(b.slug);
  const newest = (a: T, b: T) => b.publishedAt - a.publishedAt || bySlug(a, b);
  const cmp: Record<Sort, (a: T, b: T) => number> = {
    pertinence: (a, b) =>
      statusRank[a.status] - statusRank[b.status] || a.position - b.position || newest(a, b),
    nouveautes: newest,
    "prix-croissant": (a, b) => a.priceCents - b.priceCents || bySlug(a, b),
    "prix-decroissant": (a, b) => b.priceCents - a.priceCents || bySlug(a, b),
    dimensions: (a, b) => (b.area ?? -1) - (a.area ?? -1) || bySlug(a, b),
  };
  return [...rows].sort(cmp[sort]);
}

export function paginate<T>(rows: T[], page: number) {
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);
  return {
    items: rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    page: current,
    pageCount,
  };
}

/** Numéros affichés : « 1 2 3 … 26 » (null = points de suspension). */
export function pageNumbers(page: number, pageCount: number): (number | null)[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const set = new Set([1, 2, page - 1, page, page + 1, pageCount - 1, pageCount]);
  const pages = [...set].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  for (const p of pages) {
    if (out.length && p - (out[out.length - 1] ?? 0) > 1) out.push(null);
    out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Transmission compacte au navigateur (compteur en direct du tiroir de filtres)
// ---------------------------------------------------------------------------

/** Lignes en tableaux d'indices : [prix, famille, taille, orientation, type, artiste, vendue, ...styles]. */
export type PackedRows = { artists: string[]; styles: string[]; rows: number[][] };

const FAMILY_VALUES = FAMILIES.map((x) => x.value);
const SIZE_VALUES = SIZES.map((x) => x.value);
const ORIENTATION_VALUES = ORIENTATIONS.map((x) => x.value);
const KIND_VALUES = KINDS.map((x) => x.value);

export function packRows(rows: FacetRow[]): PackedRows {
  const artists: string[] = [];
  const styles: string[] = [];
  const index = (list: string[], v: string) => {
    let i = list.indexOf(v);
    if (i < 0) i = list.push(v) - 1;
    return i;
  };
  return {
    artists,
    styles,
    rows: rows.map((r) => [
      r.priceCents,
      r.family ? FAMILY_VALUES.indexOf(r.family) : -1,
      r.size ? SIZE_VALUES.indexOf(r.size) : -1,
      r.orientation ? ORIENTATION_VALUES.indexOf(r.orientation) : -1,
      KIND_VALUES.indexOf(r.kind),
      index(artists, r.artist),
      r.sold ? 1 : 0,
      ...r.styles.map((s) => index(styles, s)),
    ]),
  };
}

export function unpackRows(p: PackedRows): FacetRow[] {
  return p.rows.map(([price, family, size, orientation, kind, artist, sold, ...styles]) => ({
    priceCents: price,
    family: FAMILY_VALUES[family] ?? null,
    size: SIZE_VALUES[size] ?? null,
    orientation: ORIENTATION_VALUES[orientation] ?? null,
    kind: KIND_VALUES[kind] ?? "unique",
    artist: p.artists[artist] ?? "",
    sold: sold === 1,
    styles: styles.map((s) => p.styles[s]).filter((s): s is string => !!s),
  }));
}

// ---------------------------------------------------------------------------
// URL
// ---------------------------------------------------------------------------

type RawParams = URLSearchParams | Record<string, string | string[] | undefined>;

function read(params: RawParams, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const v = params[key];
  return Array.isArray(v) ? v[0] : v;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function list<T extends string>(raw: string | undefined, allowed?: readonly T[]): T[] {
  if (!raw) return [];
  const values = raw
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter((v) => v.length <= 80 && SLUG.test(v));
  const kept = allowed ? values.filter((v): v is T => allowed.includes(v as T)) : (values as T[]);
  return [...new Set(kept)].slice(0, 30);
}

function euros(raw: string | undefined): number | null {
  if (!raw || !/^\d{1,7}$/.test(raw)) return null;
  return Number(raw);
}

export function parseQuery(params: RawParams): CollectionQuery {
  const [rawMin, rawMax] = (read(params, "prix") ?? "").split("-");
  let priceMin = euros(rawMin);
  let priceMax = euros(rawMax);
  if (priceMin !== null && priceMax !== null && priceMin > priceMax)
    [priceMin, priceMax] = [priceMax, priceMin];

  const sortRaw = read(params, "tri");
  const sort = SORTS.some((s) => s.value === sortRaw) ? (sortRaw as Sort) : "pertinence";
  const pageRaw = Number(read(params, "page"));
  const page = Number.isInteger(pageRaw) && pageRaw > 1 && pageRaw < 10_000 ? pageRaw : 1;

  return {
    filters: {
      inStock: read(params, "stock") !== "tout",
      priceMin,
      priceMax,
      family: list(
        read(params, "famille"),
        FAMILIES.map((x) => x.value),
      ),
      size: list(
        read(params, "taille"),
        SIZES.map((x) => x.value),
      ),
      artist: list(read(params, "artiste")),
      style: list(read(params, "style")),
      orientation: list(
        read(params, "orientation"),
        ORIENTATIONS.map((x) => x.value),
      ),
      kind: list(
        read(params, "type"),
        KINDS.map((x) => x.value),
      ),
    },
    sort,
    page,
  };
}

/** Chaîne de requête (« ?taille=grand&prix=500-1500 »), sans les valeurs par défaut ; « » si vide. */
export function serializeQuery(q: CollectionQuery): string {
  const f = q.filters;
  const parts: [string, string][] = [];
  if (!f.inStock) parts.push(["stock", "tout"]);
  if (f.priceMin !== null || f.priceMax !== null)
    parts.push(["prix", `${f.priceMin ?? ""}-${f.priceMax ?? ""}`]);
  const lists: [string, string[]][] = [
    ["famille", f.family],
    ["taille", f.size],
    ["artiste", f.artist],
    ["style", f.style],
    ["orientation", f.orientation],
    ["type", f.kind],
  ];
  for (const [k, v] of lists) if (v.length) parts.push([k, v.join(",")]);
  if (q.sort !== "pertinence") parts.push(["tri", q.sort]);
  if (q.page > 1) parts.push(["page", String(q.page)]);
  if (!parts.length) return "";
  return `?${parts.map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%2C/g, ",")}`).join("&")}`;
}

/** Vrai si la page affiche une combinaison de filtres ou un tri (à ne pas indexer, 9.2). */
export function isRefined(q: CollectionQuery): boolean {
  return activeFilterCount(q.filters) > 0 || q.sort !== "pertinence";
}
