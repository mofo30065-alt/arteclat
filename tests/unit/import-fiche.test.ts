import { describe, expect, it } from "vitest";
import {
  altText,
  cleanAccordionHtml,
  cleanTags,
  normalizeArtistName,
  normalizeCase,
  orientationOf,
  parseDimensions,
  parseFiche,
  parseFormatLabel,
  readVariants,
  slugify,
  splitTechniqueSupport,
  type Fiche,
} from "@/lib/import/fiche";

function fiche(over: Partial<Fiche>): Fiche {
  return {
    titre: "masque à gaz",
    artiste: "MISS FUCK",
    type: "Tableau",
    prix: "450.00",
    prix_barre: null,
    disponible: "Oui",
    reference: "N11096-TA-60x60-U",
    catalogue: "Tableaux",
    tags: ["format-moyen", "style:street-art", "couleur:noir", "seo-ia", "Paris"],
    url: "https://example.test/products/masque",
    description_html: "",
    description_texte:
      "Œuvre originale · Pièce unique\nAEROSOL, ACRYLIQUE, pochoir sur TOILE SUR CHASSIS\n▪ Dimensions : 60 × 60 cm\n▪ Format : moyen format\n▪ Signature : Recto",
    photos: [],
    variantes: [{ titre: "Default Title", prix: "450.00", sku: "X", disponible: true }],
    ...over,
  };
}

describe("texte", () => {
  it("slugify retire accents, apostrophes et ligatures", () => {
    expect(slugify("L'OISEAU NOIR")).toBe("l-oiseau-noir");
    expect(slugify("Œuvre à gaz – MISS FUCK")).toBe("oeuvre-a-gaz-miss-fuck");
    expect(slugify("OBEY : SHEPARD FAIREY")).toBe("obey-shepard-fairey");
  });

  it("rapproche les noms d'artistes écrits différemment", () => {
    expect(normalizeArtistName("Craig & Emer")).toBe(normalizeArtistName("CRAIG  &  EMER"));
    expect(normalizeArtistName("Jérôme Mesnager")).toBe("JEROME MESNAGER");
  });

  it("normalise la casse et les accents de la technique", () => {
    expect(normalizeCase("AEROSOL, ACRYLIQUE, pochoir")).toBe("Aérosol, acrylique, pochoir");
    expect(normalizeCase("TOILE SUR CHASSIS")).toBe("Toile sur châssis");
    expect(normalizeCase("0")).toBeNull();
  });
});

describe("description (18.3)", () => {
  it("lit les dimensions, y compris décimales et profondeur", () => {
    expect(parseDimensions("▪ Dimensions : 60 × 60 cm")).toEqual({
      width: 60,
      height: 60,
      depth: null,
    });
    expect(parseDimensions("• Dimensions : 18.0 x 24,5 cm")).toEqual({
      width: 18,
      height: 24.5,
      depth: null,
    });
    expect(parseDimensions("Dimensions : 30 x 20 x 10 cm")).toEqual({
      width: 30,
      height: 20,
      depth: 10,
    });
    expect(parseDimensions("Dimensions : 33 x24 cm")).toEqual({
      width: 33,
      height: 24,
      depth: null,
    });
  });

  it("reconnaît les formats", () => {
    expect(parseFormatLabel("tres grand format")).toBe("tres-grand");
    expect(parseFormatLabel("Très grand format")).toBe("tres-grand");
    expect(parseFormatLabel("grand format")).toBe("grand");
    expect(parseFormatLabel("petit format")).toBe("petit");
  });

  it("calcule l'orientation", () => {
    expect(orientationOf(120, 80)).toBe("paysage");
    expect(orientationOf(18, 24)).toBe("portrait");
    expect(orientationOf(60, 62)).toBe("carre");
  });

  it("sépare technique et support sur le « sur » en minuscules", () => {
    expect(splitTechniqueSupport("AEROSOL, ACRYLIQUE, pochoir sur TOILE SUR CHASSIS")).toEqual({
      technique: "Aérosol, acrylique, pochoir",
      support: "Toile sur châssis",
    });
    expect(
      splitTechniqueSupport(
        "Sculpture Pièce unique: AEROSOL, TECHNIQUE MIXTE, sur cassettes audio. Encadré.",
      ),
    ).toEqual({
      technique: "Aérosol, technique mixte",
      support: "Cassettes audio",
    });
  });
});

describe("variantes (D14, D15)", () => {
  it("distingue formats de tirage et exemplaires numérotés", () => {
    const { printFormats, numbered } = readVariants([
      { titre: "30cm x 45cm", prix: "75.00", sku: "B", disponible: true },
      { titre: "24cm x 36cm", prix: "60.00", sku: "A", disponible: true },
      { titre: "40cm x 60cm aluminium", prix: "162.00", sku: "C", disponible: true },
      { titre: "2/30", prix: "60.00", disponible: false },
      { titre: "3/30", prix: "60.00", disponible: true },
    ]);
    expect(printFormats.map((f) => f.label)).toEqual([
      "24 × 36 cm",
      "30 × 45 cm",
      "40 × 60 cm, tirage sur aluminium",
    ]);
    expect(printFormats[2]).toMatchObject({
      price_cents: 16200,
      finish: "aluminium",
      width_cm: 40,
    });
    expect(numbered).toEqual([
      { number: "2/30", total: 30, available: false },
      { number: "3/30", total: 30, available: true },
    ]);
  });
});

describe("parseFiche", () => {
  it("pièce unique au format récent", () => {
    const p = parseFiche(fiche({}));
    expect(p).toMatchObject({
      title: "Masque à gaz",
      kind: "unique",
      stock: 1,
      status: "available",
      technique: "Aérosol, acrylique, pochoir",
      support: "Toile sur châssis",
      widthCm: 60,
      heightCm: 60,
      format: "moyen",
      orientation: "carre",
      priceCents: 45000,
      signature: "Recto",
      style: "street-art",
      colors: ["noir"],
    });
    // Les tags techniques du partenaire disparaissent.
    expect(p.tags).toEqual(["couleur:noir", "format-moyen", "style:street-art"]);
    expect(p.accordions.map((a) => a.title)).toContain("Caractéristiques & style");
  });

  it("œuvre vendue", () => {
    const p = parseFiche(fiche({ disponible: "Non (vendu)" }));
    expect(p.status).toBe("sold");
    expect(p.stock).toBe(0);
  });

  it("édition numérotée : stock = exemplaires disponibles, même si la fiche dit « Pièce unique »", () => {
    const p = parseFiche(
      fiche({
        type: "Editions d'art",
        description_texte:
          "Œuvre originale de l'artiste X\nÉdition d'art Pièce unique: LINOGRAVURE, sur PAPIER.\n• Dimensions : 18.0 x 24.0 cm",
        variantes: [
          { titre: "2/40", prix: "40.00", disponible: true },
          { titre: "3/40", prix: "40.00", disponible: false },
          { titre: "4/40", prix: "40.00", disponible: true },
        ],
      }),
    );
    expect(p).toMatchObject({
      kind: "edition",
      editionSize: 40,
      stock: 2,
      editionNumber: null,
      typeLabel: "Édition d'art",
      technique: "Linogravure",
      support: "Papier",
    });
  });

  it("photographie en plusieurs formats : prix du plus petit, formats importés", () => {
    const p = parseFiche(
      fiche({
        type: "Photo",
        prix: "75.00",
        description_texte:
          "Photographie d’art · Édition limitée à 30 exemplaires, tous formats confondus",
        tags: ["format-petit"],
        variantes: [
          { titre: "30cm x 45cm", prix: "75.00", disponible: true },
          { titre: "24cm x 36cm", prix: "60.00", disponible: true },
          { titre: "1/30", prix: "60.00", disponible: true },
          { titre: "2/30", prix: "60.00", disponible: true },
        ],
      }),
    );
    expect(p).toMatchObject({
      typeLabel: "Photographie",
      kind: "edition",
      editionSize: 30,
      stock: 2,
      priceCents: 6000,
      widthCm: 24,
      heightCm: 36,
      format: "petit",
    });
    expect(p.printFormats).toHaveLength(2);
  });

  it("format absent de la description : repris des tags", () => {
    const p = parseFiche(
      fiche({
        description_texte:
          "Œuvre originale · Pièce unique\nHUILE sur TOILE\n▪ Dimensions : 100 × 80 cm",
        tags: ["format-grand"],
      }),
    );
    expect(p.format).toBe("grand");
  });
});

describe("nettoyage des accordéons (D16)", () => {
  it("retire galeries physiques, liens et phrases tronquées ; garde les décimales", () => {
    const html =
      '<p style="x">Masque à gaz est une toile de 18.5 × 24 cm, pièce unique référencée N1, disponible à la Galerie Art Génération Paris. Elle mesure 60 cm.</p>' +
      "<p>Visible en galerie à Lyon, 59 quai Saint-Vincent.</p>" +
      '<p>À découvrir aussi : <a href="/collections/x">street art</a></p>' +
      "<p>Toutes les œuvres sont des pièces uniques sur toile, réal</p>";
    expect(cleanAccordionHtml(html)).toBe(
      "<p>Masque à gaz est une toile de 18.5 × 24 cm, pièce unique référencée N1. Elle mesure 60 cm.</p>",
    );
  });

  it("remplace la marque uniquement dans les phrases sur le certificat", () => {
    const html =
      "<p>Elle est livrée avec son certificat d’authenticité Art Génération.</p><p>Retrait possible en galerie Art Génération ou échange sous 90 jours.</p>";
    expect(cleanAccordionHtml(html)).toBe(
      "<p>Elle est livrée avec son certificat d’authenticité Art Éclat.</p>",
    );
  });
});

describe("divers", () => {
  it("texte alternatif", () => {
    const a = {
      title: "Masque à gaz",
      artistName: "MISS FUCK",
      typeLabel: "Tableau",
      widthCm: 60,
      heightCm: 60,
      depthCm: null,
    };
    expect(altText(a, false)).toBe("Masque à gaz – MISS FUCK, tableau, 60 × 60 cm");
    expect(altText(a, true)).toBe(
      "Masque à gaz – MISS FUCK, tableau, 60 × 60 cm, vue en situation",
    );
  });

  it("tags nettoyés et dédoublonnés", () => {
    expect(
      cleanTags(["Paris", "seo-ia", "Galerie Lyon", "Style:Street-Art", "style:street-art"]),
    ).toEqual(["style:street-art"]);
  });
});
