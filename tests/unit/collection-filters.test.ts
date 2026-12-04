import { describe, expect, it } from "vitest";
import {
  collectionItems,
  type CatalogItem,
  type CollectionCategory,
} from "@/lib/catalog/collection";
import {
  DEFAULT_FILTERS,
  PAGE_SIZE,
  applyFilters,
  facetCounts,
  isRefined,
  mixPrices,
  packRows,
  pageNumbers,
  paginate,
  parseQuery,
  priceBounds,
  serializeQuery,
  sortRows,
  unpackRows,
  type Filters,
} from "@/lib/catalog/filters";

let n = 0;
function item(p: Partial<CatalogItem>): CatalogItem {
  n += 1;
  return {
    id: `id-${n}`,
    slug: p.slug ?? `oeuvre-${n}`,
    title: `Œuvre ${n}`,
    artist: "artiste-a",
    artistName: "Artiste A",
    artistId: "art-a",
    catalogueId: "cat-tableaux",
    family: "tableau",
    size: "moyen",
    orientation: "portrait",
    kind: "unique",
    styles: [],
    typeLabel: "Tableau",
    widthCm: 50,
    heightCm: 60,
    area: 3000,
    priceCents: 50_000,
    compareAtCents: null,
    hasVariants: false,
    status: "available",
    sold: false,
    publishedAt: 1_000 + n,
    position: 0,
    image: null,
    image2: null,
    links: {},
    ...p,
  };
}

const filters = (f: Partial<Filters>): Filters => ({ ...DEFAULT_FILTERS, ...f });

describe("filtres de collection (9.3)", () => {
  const grand400 = item({ slug: "grand-400", size: "grand", priceCents: 40_000 });
  const grand500 = item({ slug: "grand-500", size: "grand", priceCents: 50_000 });
  const grand1200 = item({ slug: "grand-1200", size: "grand", priceCents: 120_000 });
  const grand1500 = item({ slug: "grand-1500", size: "grand", priceCents: 150_000 });
  const grand1501 = item({ slug: "grand-1501", size: "grand", priceCents: 150_100 });
  const moyen800 = item({ slug: "moyen-800", size: "moyen", priceCents: 80_000 });
  const grandVendu = item({
    slug: "grand-vendu",
    size: "grand",
    priceCents: 90_000,
    status: "sold",
    sold: true,
  });
  const grandReserve = item({
    slug: "grand-reserve",
    size: "grand",
    priceCents: 70_000,
    status: "reserved",
  });
  const rows = [
    grand400,
    grand500,
    grand1200,
    grand1500,
    grand1501,
    moyen800,
    grandVendu,
    grandReserve,
  ];

  it("« Grand format » + prix 500–1 500 € renvoie exactement les bonnes œuvres (bornes incluses)", () => {
    const { filters: f } = parseQuery({ taille: "grand", prix: "500-1500" });
    expect(
      applyFilters(rows, f)
        .map((r) => r.slug)
        .sort(),
    ).toEqual(["grand-1200", "grand-1500", "grand-500", "grand-reserve"].sort());
  });

  it("les œuvres vendues n'apparaissent qu'en désactivant « En stock uniquement »", () => {
    expect(applyFilters(rows, DEFAULT_FILTERS).some((r) => r.sold)).toBe(false);
    const withSold = applyFilters(rows, parseQuery({ stock: "tout" }).filters);
    expect(withSold.map((r) => r.slug)).toContain("grand-vendu");
    expect(withSold).toHaveLength(rows.length);
  });

  it("une œuvre réservée reste visible avec « En stock uniquement »", () => {
    expect(applyFilters(rows, DEFAULT_FILTERS).map((r) => r.slug)).toContain("grand-reserve");
  });

  it("compteurs : chaque facette ignore sa propre sélection", () => {
    const counts = facetCounts(rows, filters({ size: ["grand"] }));
    expect(counts.size.get("grand")).toBe(6); // vendue exclue (en stock uniquement)
    expect(counts.size.get("moyen")).toBe(1);
    expect(counts.family.get("tableau")).toBe(6);
  });

  it("style : une œuvre correspond si elle porte au moins un des styles cochés", () => {
    const a = item({ styles: ["pop-art"] });
    const b = item({ styles: ["tableaux-abstraits", "figuratif"] });
    const c = item({ styles: [] });
    expect(applyFilters([a, b, c], filters({ style: ["figuratif", "pop-art"] }))).toEqual([a, b]);
  });

  it("bornes du curseur de prix en euros entiers", () => {
    expect(priceBounds([item({ priceCents: 4_550 }), item({ priceCents: 129_999 })])).toEqual({
      min: 45,
      max: 1300,
    });
  });
});

describe("tri et pagination (9.2)", () => {
  const a = item({ slug: "a", priceCents: 300, publishedAt: 10, area: 100 });
  const b = item({ slug: "b", priceCents: 100, publishedAt: 30, area: null });
  const c = item({
    slug: "c",
    priceCents: 200,
    publishedAt: 20,
    area: 900,
    status: "sold",
    sold: true,
  });

  it("prix croissant / décroissant, nouveautés, dimensions (plus grandes d'abord)", () => {
    expect(sortRows([a, b, c], "prix-croissant").map((x) => x.slug)).toEqual(["b", "c", "a"]);
    expect(sortRows([a, b, c], "prix-decroissant").map((x) => x.slug)).toEqual(["a", "c", "b"]);
    expect(sortRows([a, b, c], "nouveautes").map((x) => x.slug)).toEqual(["b", "c", "a"]);
    expect(sortRows([a, b, c], "dimensions").map((x) => x.slug)).toEqual(["c", "a", "b"]);
  });

  it("pertinence : disponibles d'abord, puis ordre manuel, puis gammes de prix mélangées", () => {
    const x = item({ slug: "x", position: 2, publishedAt: 99 });
    const y = item({ slug: "y", position: 1, publishedAt: 1 });
    expect(sortRows([c, x, y], "pertinence").map((r) => r.slug)).toEqual(["y", "x", "c"]);
  });

  it("pertinence : les gammes de prix sont mélangées, même si l'import les a groupées", () => {
    // 40 éditions à 60 € importées en dernier, puis 40 œuvres de 300 € à 12 000 €.
    const cheap = Array.from({ length: 40 }, (_, i) =>
      item({ slug: `ed-${i}`, priceCents: 6_000, publishedAt: 1000 + i, artist: "photo" }),
    );
    const others = Array.from({ length: 40 }, (_, i) =>
      item({
        slug: `t-${i}`,
        priceCents: 30_000 + i * 30_000,
        publishedAt: i,
        artist: `a${i % 5}`,
      }),
    );
    const sorted = sortRows([...cheap, ...others], "pertinence");
    expect(sorted).toHaveLength(80);
    expect(new Set(sorted.map((r) => r.slug)).size).toBe(80);
    // Sur la première page, chaque groupe de 8 mêle des œuvres à 60 € et des œuvres plus chères
    // (les dernières pages, une fois les gammes hautes épuisées, gardent les tirages restants).
    for (let i = 0; i < 48; i += 8) {
      const prices = sorted.slice(i, i + 8).map((r) => r.priceCents);
      expect(prices.some((p) => p === 6_000)).toBe(true);
      expect(Math.max(...prices)).toBeGreaterThan(6_000);
    }
    // Gammes logarithmiques de 60 € à 12 000 € : < 228 €, < 866 €, < 3 284 €, au-delà.
    // Le premier tour prend une œuvre dans chacune des 4 gammes.
    const band = (p: number) => (p < 22_800 ? 0 : p < 86_600 ? 1 : p < 328_400 ? 2 : 3);
    expect(new Set(sorted.slice(0, 4).map((r) => band(r.priceCents))).size).toBe(4);
    // Ordre stable d'un affichage à l'autre (pagination fiable).
    expect(sortRows([...others, ...cheap].reverse(), "pertinence").map((r) => r.slug)).toEqual(
      sorted.map((r) => r.slug),
    );
  });

  it("mélange : évite deux œuvres du même artiste à la suite quand c'est possible", () => {
    const rows = Array.from({ length: 24 }, (_, i) =>
      item({ slug: `m-${i}`, priceCents: (i + 1) * 10_000, artist: i % 3 === 0 ? "x" : `y${i}` }),
    );
    const out = mixPrices(rows);
    for (let i = 1; i < out.length; i++) expect(out[i]!.artist === out[i - 1]!.artist).toBe(false);
  });

  it("48 œuvres par page, page hors limites ramenée à la dernière", () => {
    const many = Array.from({ length: 100 }, () => item({}));
    expect(paginate(many, 1).items).toHaveLength(PAGE_SIZE);
    const last = paginate(many, 99);
    expect(last.page).toBe(3);
    expect(last.pageCount).toBe(3);
    expect(last.items).toHaveLength(4);
  });

  it("numéros de page « 1 2 3 … 26 »", () => {
    expect(pageNumbers(1, 26)).toEqual([1, 2, null, 25, 26]);
    expect(pageNumbers(10, 26)).toEqual([1, 2, null, 9, 10, 11, null, 25, 26]);
    expect(pageNumbers(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("URL partageable", () => {
  it("aller-retour : les paramètres décrivent exactement l'état", () => {
    const q = parseQuery({
      stock: "tout",
      prix: "500-1500",
      taille: "grand,tres-grand",
      famille: "tableau",
      artiste: "obey-shepard-fairey",
      tri: "prix-croissant",
      page: "2",
    });
    const s = serializeQuery(q);
    expect(s).toBe(
      "?stock=tout&prix=500-1500&famille=tableau&taille=grand,tres-grand&artiste=obey-shepard-fairey&tri=prix-croissant&page=2",
    );
    expect(parseQuery(new URLSearchParams(s.slice(1)))).toEqual(q);
  });

  it("valeurs par défaut absentes de l'URL ; état non filtré = indexable", () => {
    const q = parseQuery({});
    expect(serializeQuery(q)).toBe("");
    expect(isRefined(q)).toBe(false);
    expect(isRefined(parseQuery({ taille: "grand" }))).toBe(true);
    expect(isRefined(parseQuery({ tri: "nouveautes" }))).toBe(true);
    expect(isRefined(parseQuery({ page: "3" }))).toBe(false);
  });

  it("valeurs invalides ignorées, bornes de prix inversées remises dans l'ordre", () => {
    const q = parseQuery({
      taille: "geant,grand",
      famille: "<script>",
      prix: "1500-500",
      tri: "hasard",
      page: "-4",
      artiste: "Bad Slug,ok-slug",
    });
    expect(q.filters.size).toEqual(["grand"]);
    expect(q.filters.family).toEqual([]);
    expect(q.filters.priceMin).toBe(500);
    expect(q.filters.priceMax).toBe(1500);
    expect(q.filters.artist).toEqual(["ok-slug"]);
    expect(q.sort).toBe("pertinence");
    expect(q.page).toBe(1);
  });

  it("transmission compacte au navigateur sans perte", () => {
    const rows = [
      item({ styles: ["pop-art", "figuratif"], artist: "x", orientation: null, size: null }),
      item({ sold: true, family: "photo", kind: "edition", artist: "y" }),
    ];
    const keys = [
      "priceCents",
      "family",
      "size",
      "orientation",
      "kind",
      "artist",
      "styles",
      "sold",
    ];
    const pick = (r: CatalogItem) =>
      Object.fromEntries(keys.map((k) => [k, r[k as keyof CatalogItem]]));
    expect(unpackRows(packRows(rows))).toEqual(rows.map(pick));
  });
});

describe("appartenance aux collections (9.1)", () => {
  let catN = 0;
  // Chaque collection de test a son propre id (t2 n'est relié qu'à « c1 »).
  const cat = (p: Partial<CollectionCategory>): CollectionCategory => ({
    id: `autre-${++catN}`,
    slug: "c",
    kind: "theme",
    name: "C",
    heading: null,
    subheading: null,
    eyebrow: null,
    introHtml: null,
    imagePath: null,
    rule: {},
    ...p,
  });
  const slugs = new Map([
    ["cat-tableaux", "tableaux-contemporains"],
    ["cat-editions", "editions-art"],
  ]);
  const t1 = item({ slug: "t1", priceCents: 25_000 });
  const t2 = item({ slug: "t2", priceCents: 35_000, links: { c1: 3 } });
  const e1 = item({
    slug: "e1",
    catalogueId: "cat-editions",
    family: "edition",
    priceCents: 4_000,
  });
  const catalog = [t1, t2, e1];

  it("catalogue : catalogue principal ou lien secondaire", () => {
    const tableaux = cat({ id: "cat-tableaux", kind: "catalogue" });
    expect(collectionItems(tableaux, catalog, slugs).map((i) => i.slug)).toEqual(["t1", "t2"]);
    const e1Linked = { ...e1, links: { "cat-tableaux": 0 } };
    expect(collectionItems(tableaux, [e1Linked], slugs)).toHaveLength(1);
  });

  it("prix : règle sur le prix, limitée à un catalogue si demandé", () => {
    const moins300 = cat({
      kind: "prix",
      rule: { max_price_cents: 30_000, catalogue: "tableaux-contemporains" },
    });
    expect(collectionItems(moins300, catalog, slugs).map((i) => i.slug)).toEqual(["t1"]);
    const moins50 = cat({ kind: "prix", rule: { max_price_cents: 5_000 } });
    expect(collectionItems(moins50, catalog, slugs).map((i) => i.slug)).toEqual(["e1"]);
  });

  it("thème : liens matérialisés, avec leur position manuelle", () => {
    const theme = cat({ id: "c1", kind: "theme", rule: { tags: ["x"] } });
    const out = collectionItems(theme, catalog, slugs);
    expect(out.map((i) => [i.slug, i.position])).toEqual([["t2", 3]]);
  });

  it("artiste, format, toutes les œuvres", () => {
    expect(
      collectionItems(cat({ kind: "artiste", rule: { artist_id: "art-a" } }), catalog, slugs),
    ).toHaveLength(3);
    expect(
      collectionItems(cat({ kind: "format", rule: { format: "grand" } }), catalog, slugs),
    ).toHaveLength(0);
    expect(
      collectionItems(cat({ kind: "selection", rule: { all: true } }), catalog, slugs),
    ).toHaveLength(3);
  });

  it("nouveautés : les N derniers ajouts disponibles", () => {
    const sold = item({ slug: "recent-vendu", publishedAt: 99_999, status: "sold", sold: true });
    const out = collectionItems(
      cat({ kind: "selection", rule: { newest: 2 } }),
      [...catalog, sold],
      slugs,
    );
    expect(out.map((i) => i.slug)).toEqual(["e1", "t2"]);
  });
});
