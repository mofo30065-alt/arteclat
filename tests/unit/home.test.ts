import { describe, expect, it } from "vitest";
import type { CatalogItem } from "@/lib/catalog/collection";
import { artistSelection, newestAvailable } from "@/lib/home/artworks";
import { fillVars, homeVars, parseSection, parseSections, type HomeRow } from "@/lib/home/sections";
import { frenchSpacing } from "@/lib/text";

const NBSP = " ";
const NNBSP = " ";

describe("frenchSpacing", () => {
  it("met une espace insécable avant « : » et fine avant « ; ! ? »", () => {
    expect(frenchSpacing("NOUVEAUTÉS : TOUT JUSTE ARRIVÉES !")).toBe(
      `NOUVEAUTÉS${NBSP}: TOUT JUSTE ARRIVÉES${NNBSP}!`,
    );
    expect(frenchSpacing("Comment ça marche?")).toBe(`Comment ça marche${NNBSP}?`);
    expect(frenchSpacing("un ; deux")).toBe(`un${NNBSP}; deux`);
  });

  it("met des espaces insécables dans les guillemets", () => {
    expect(frenchSpacing("le lien «Renoncer au contrat ici» en bas")).toBe(
      `le lien «${NBSP}Renoncer au contrat ici${NBSP}» en bas`,
    );
  });

  it("ne touche ni aux adresses, ni aux heures, ni aux ponctuations doubles", () => {
    expect(frenchSpacing("https://exemple.fr")).toBe("https://exemple.fr");
    expect(frenchSpacing("à 10:30")).toBe("à 10:30");
    expect(frenchSpacing("Vraiment ?!")).toBe(`Vraiment${NNBSP}?!`);
  });

  it("est idempotente", () => {
    const once = frenchSpacing("Question : « oui » ?");
    expect(frenchSpacing(once)).toBe(once);
  });
});

describe("variables des textes", () => {
  const vars = homeVars({
    reservation_days: 7,
    shipping_cents: 6000,
    shipping_delay_label: "3 à 5 jours ouvrés",
    withdrawal_days: 14,
  });

  it("remplace les variables connues par les valeurs de settings", () => {
    expect(fillVars("{{reservation_days}} jours, forfait {{ shipping_price }}", vars)).toBe(
      `7 jours, forfait 60${NBSP}€`,
    );
  });

  it("laisse une variable inconnue telle quelle", () => {
    expect(fillVars("{{inconnue}}", vars)).toBe("{{inconnue}}");
  });
});

describe("parseSections", () => {
  const vars = { reservation_days: "7" };
  const row = (type: string, content: unknown, position = 0, enabled = true): HomeRow => ({
    id: `${type}-${position}`,
    type,
    position,
    enabled,
    content,
  });

  it("respecte l'ordre et ignore les sections désactivées ou inconnues", () => {
    const sections = parseSections(
      [
        row("faq", { title: "FAQ", items: [{ question: "Q ?", answer: "R" }] }, 2),
        row("new_arrivals", { title: "Nouveautés" }, 1),
        row("about", { title: "À propos", paragraphs: ["Texte"] }, 0, false),
        row("instagram", { title: "Instagram" }, 3),
        row("inconnu", {}, 4),
      ],
      vars,
    );
    expect(sections.map((s) => s.type)).toEqual(["new_arrivals", "faq"]);
  });

  it("retire les visuels désactivés ou sans image et masque une rangée vide", () => {
    const s = parseSection(
      row("universes", {
        title: "Univers",
        items: [
          { title: "A", image: "site/a.jpg", href: "/collections/a" },
          { title: "B", image: "site/b.jpg", href: "/collections/b", enabled: false },
          { title: "C", image: null, href: "/collections/c" },
        ],
      }),
      vars,
    );
    expect(s?.type === "universes" && s.items.map((i) => i.title)).toEqual(["A"]);
    expect(parseSection(row("universes", { title: "U", items: [] }), vars)).toBeNull();
  });

  it("garde seulement les diapositives actives avec une image", () => {
    const s = parseSection(
      row("hero", {
        slides: [
          { title: "UN", image: "site/1.jpg", href: "/a", enabled: true },
          { title: "DEUX", image: null, href: "/b" },
          { title: "TROIS", image: "site/3.jpg", href: "/c", enabled: false },
        ],
      }),
      vars,
    );
    expect(s?.type === "hero" && s.slides.map((x) => x.title)).toEqual(["UN"]);
  });

  it("applique les variables et la typographie aux textes", () => {
    const s = parseSection(
      row("how_to_buy", {
        title: "En 3 étapes",
        steps: [{ title: "Réservée", text: "Pendant {{reservation_days}} jours !" }],
      }),
      vars,
    );
    expect(s?.type === "how_to_buy" && s.steps[0]?.text).toBe(`Pendant 7 jours${NNBSP}!`);
  });

  it("n'affiche les avis que s'il en existe de réels", () => {
    expect(parseSection(row("reviews", { title: "Avis" }), vars)).toBeNull();
    const s = parseSection(
      row("reviews", { title: "Avis", items: [{ author: "Claire", text: "Parfait" }] }),
      vars,
    );
    expect(s?.type === "reviews" && s.items).toHaveLength(1);
  });

  it("tolère un contenu mal formé", () => {
    expect(parseSection(row("faq", "pas un objet"), vars)).toBeNull();
    expect(parseSection(row("featured_artist", { title: "Sans artiste" }), vars)).toBeNull();
    const s = parseSection(row("new_arrivals", { title: "N", limit: "douze" }), vars);
    expect(s?.type === "new_arrivals" && s.limit).toBe(12);
  });
});

describe("œuvres de l'accueil", () => {
  let n = 0;
  const item = (p: Partial<CatalogItem>): CatalogItem => {
    n += 1;
    return {
      id: `i${n}`,
      slug: p.slug ?? `o-${n}`,
      title: "Œuvre",
      artist: "autre",
      artistName: "Autre",
      artistId: "x",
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
      priceCents: 45_000,
      compareAtCents: null,
      hasVariants: false,
      status: "available",
      sold: false,
      publishedAt: n,
      position: 0,
      image: null,
      image2: null,
      links: {},
      ...p,
    };
  };

  it("nouveautés : les plus récentes disponibles, de la plus récente à la plus ancienne", () => {
    const catalog = [
      item({ slug: "ancienne", publishedAt: 1 }),
      item({ slug: "vendue-recente", publishedAt: 9, status: "sold", sold: true }),
      item({ slug: "recente", publishedAt: 8 }),
      item({ slug: "moyenne", publishedAt: 5 }),
    ];
    expect(newestAvailable(catalog, 2).map((i) => i.slug)).toEqual(["recente", "moyenne"]);
  });

  it("artiste : ses œuvres du catalogue demandé, disponibles d'abord", () => {
    const catalog = [
      item({ slug: "t-vendu", artist: "mesnager", status: "sold", sold: true }),
      item({ slug: "t-dispo", artist: "mesnager" }),
      item({ slug: "edition", artist: "mesnager", catalogueId: "cat-editions" }),
      item({ slug: "autre-artiste" }),
    ];
    expect(artistSelection(catalog, "mesnager", 5, "cat-tableaux").map((i) => i.slug)).toEqual([
      "t-dispo",
      "t-vendu",
    ]);
    expect(artistSelection(catalog, "mesnager", 1, "cat-tableaux").map((i) => i.slug)).toEqual([
      "t-dispo",
    ]);
  });

  it("artiste : toutes ses œuvres si le catalogue demandé n'a rien de disponible", () => {
    const catalog = [
      item({ slug: "edition", artist: "obey", catalogueId: "cat-editions" }),
      item({ slug: "t-vendu", artist: "obey", status: "sold", sold: true }),
    ];
    expect(artistSelection(catalog, "obey", 4, "cat-tableaux")[0]?.slug).toBe("edition");
  });
});
