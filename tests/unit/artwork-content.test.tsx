import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CatalogItem } from "@/lib/catalog/collection";

vi.mock("@/lib/env", () => ({
  publicEnv: { supabaseUrl: "https://projet.supabase.co", supabaseKey: "cle", siteUrl: "" },
}));
// Actions serveur (écriture en base) : remplacées dans les tests de composants.
vi.mock("@/app/(site)/oeuvres/actions", () => ({
  requestAvailabilityAlert: vi.fn(),
  followArtist: vi.fn(),
}));

const {
  artworkDimensions,
  artworkJsonLd,
  availability,
  characteristics,
  editionLine,
  jsonLdString,
  maxQuantity,
  similarArtworks,
  summaryBullets,
  techniqueLine,
  whatsappMessage,
} = await import("@/lib/catalog/artwork-content");
type ArtworkDetail = import("@/lib/catalog/artwork-content").ArtworkDetail;

afterEach(cleanup);

/** Espaces insécables (typographie française) → espaces simples, pour comparer. */
const plain = (v: string | undefined) => v?.replace(/[  ]/g, " ");
const plainAll = (v: string[]) => v.map((x) => plain(x));

function artwork(p: Partial<ArtworkDetail> = {}): ArtworkDetail {
  return {
    id: "a1",
    slug: "masque-a-gaz-miss-fuck",
    title: "Masque à gaz",
    kind: "unique",
    editionSize: null,
    editionNumber: null,
    stock: 1,
    typeLabel: "Tableau",
    technique: "Aérosol, acrylique, pochoir",
    support: "Toile sur châssis",
    signature: "Recto",
    colors: ["noir", "multicolore"],
    style: "street-art",
    subject: "ART URBAIN",
    widthCm: 60,
    heightCm: 60,
    depthCm: null,
    format: "moyen",
    orientation: "carre",
    priceCents: 45_000,
    compareAtCents: null,
    reference: "N11096-TA-60x60-U",
    certificateNumber: null,
    descriptionHtml: "<p>Une œuvre <strong>forte</strong>.</p>",
    accordions: [],
    status: "available",
    reservedUntil: null,
    seoTitle: null,
    seoDescription: null,
    artist: { id: "ar1", name: "MISS FUCK", slug: "miss-fuck", bioHtml: null, href: null },
    catalogue: { name: "Tableaux", slug: "tableaux-contemporains" },
    images: [
      { path: "masque/photo-1.jpg", width: 1000, height: 1000, alt: "Masque", inSitu: false },
    ],
    variants: [],
    discover: [],
    ...p,
  };
}

describe("résumé structuré (10.1, point 5)", () => {
  it("pièce unique : « Œuvre originale · Pièce unique », technique sur support, puces", () => {
    const a = artwork();
    expect(editionLine(a)).toBe("Œuvre originale · Pièce unique");
    expect(techniqueLine(a)).toBe("Aérosol, acrylique, pochoir sur toile sur châssis");
    expect(plainAll(summaryBullets(a))).toEqual([
      "Dimensions : 60 × 60 cm",
      "Format : moyen format",
      "Signature : recto",
      "Certificat d'authenticité délivré par Art Éclat",
    ]);
  });

  it("édition limitée, tous formats confondus pour une photo vendue en plusieurs formats", () => {
    const variants = [
      { id: "v1", label: "24 × 36 cm", priceCents: 6_000, widthCm: 24, heightCm: 36, finish: null },
      { id: "v2", label: "30 × 45 cm", priceCents: 7_500, widthCm: 30, heightCm: 45, finish: null },
    ];
    const a = artwork({ kind: "edition", editionSize: 30, signature: null, variants });
    expect(editionLine(a)).toBe("Édition limitée à 30 exemplaires, tous formats confondus");
    expect(summaryBullets(a)[0]).toBe("Formats : 2 formats de tirage au choix");
    expect(plain(characteristics(a).find((r) => r.label === "Formats")?.value)).toBe(
      "24 × 36 cm · 30 × 45 cm",
    );
  });

  it("dimensions avec profondeur et caractéristiques sans champ vide", () => {
    expect(plain(artworkDimensions({ widthCm: 30, heightCm: 40.5, depthCm: 12 }) ?? "")).toBe(
      "30 × 40,5 × 12 cm",
    );
    const rows = characteristics(artwork({ subject: null, colors: [] }));
    expect(rows.map((r) => r.label)).not.toContain("Sujet");
    expect(rows.find((r) => r.label === "Type")?.value).toBe("Tableau – pièce unique");
    expect(rows.find((r) => r.label === "Style")?.value).toBe("street art");
  });
});

describe("disponibilité", () => {
  it("réservée : date limite au format jj/mm, heure de Paris", () => {
    expect(
      availability({ status: "reserved", reservedUntil: "2026-12-09T23:30:00Z", stock: 1 }),
    ).toEqual({ state: "reserved", until: "10/12" });
  });

  it("quantité : 1 pour une pièce unique, stock (max 10) pour une édition, 0 si indisponible", () => {
    expect(maxQuantity({ kind: "unique", stock: 1, status: "available" })).toBe(1);
    expect(maxQuantity({ kind: "edition", stock: 3, status: "available" })).toBe(3);
    expect(maxQuantity({ kind: "edition", stock: 40, status: "available" })).toBe(10);
    expect(maxQuantity({ kind: "unique", stock: 1, status: "reserved" })).toBe(0);
  });

  it("œuvre réservée : bloc « Réservée jusqu'au… », alerte e-mail et bouton d'achat désactivé", async () => {
    const { AvailabilityBlock } = await import("@/components/artwork/AvailabilityBlock");
    const { PurchasePanel, PurchaseProvider } = await import("@/components/artwork/Purchase");
    const a = artwork({ status: "reserved", reservedUntil: "2026-12-10T10:00:00Z" });
    const state = availability(a);
    render(
      <PurchaseProvider variants={[]} priceCents={a.priceCents} compareAtCents={null}>
        <AvailabilityBlock artwork={a} state={state} shippingDelay="3 à 5 jours ouvrés" />
        <PurchasePanel
          slug={a.slug}
          title={a.title}
          maxQty={maxQuantity(a)}
          status="reserved"
          whatsappHref={null}
        />
      </PurchaseProvider>,
    );
    expect(screen.getByText(/par un autre collectionneur jusqu'au 10\/12/)).toBeInTheDocument();
    expect(screen.getByText(/Être prévenu si elle se libère/)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Adresse e-mail" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Œuvre réservée" })).toBeDisabled();
  });

  it("disponible : délai d'expédition sans nommer le moyen de paiement (D34)", async () => {
    const { AvailabilityBlock } = await import("@/components/artwork/AvailabilityBlock");
    const { container } = render(
      <AvailabilityBlock
        artwork={artwork()}
        state={{ state: "available" }}
        shippingDelay="3 à 5 jours ouvrés"
      />,
    );
    expect(container.textContent).toContain(
      "expédiée sous 3 à 5 jours ouvrés après réception du paiement",
    );
    expect(container.textContent).not.toMatch(/virement/i);
  });
});

describe("recommandations (10.2)", () => {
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

  it("« Vous aimerez aussi » : même catalogue, même style, prix ± 40 %, sans le même artiste", () => {
    const current = item({ slug: "courante", artist: "miss-fuck", styles: ["street-art"] });
    const catalog = [
      current,
      item({ slug: "meme-artiste", artist: "miss-fuck", styles: ["street-art"] }),
      item({ slug: "proche", styles: ["street-art"], priceCents: 50_000 }),
      item({
        slug: "trop-chere",
        styles: ["street-art"],
        priceCents: 400_000,
        catalogueId: "autre",
      }),
      item({ slug: "vendue", styles: ["street-art"], status: "sold", sold: true }),
      item({ slug: "meme-catalogue", priceCents: 30_000 }),
    ];
    const slugs = similarArtworks(current, catalog).map((i) => i.slug);
    expect(slugs[0]).toBe("proche");
    expect(slugs).toContain("meme-catalogue");
    expect(slugs).not.toContain("meme-artiste");
    expect(slugs).not.toContain("vendue");
    expect(slugs).not.toContain("trop-chere");
  });
});

describe("données structurées (10.4)", () => {
  const opts = {
    url: "https://art-eclat.fr/oeuvres/masque-a-gaz-miss-fuck",
    imageUrl: (p: string) => `https://cdn.test/${p}`,
    shippingCents: 6_000,
    withdrawalDays: 14,
  };

  it("Product + VisualArtwork, offre en euros, livraison 60 €, retour 14 jours", () => {
    const ld = artworkJsonLd(artwork(), opts);
    expect(ld["@type"]).toBe("Product");
    expect(ld.additionalType).toBe("https://schema.org/VisualArtwork");
    expect(ld.sku).toBe("N11096-TA-60x60-U");
    expect(ld.brand).toEqual({ "@type": "Brand", name: "MISS FUCK" });
    expect(ld.image).toEqual(["https://cdn.test/masque/photo-1.jpg"]);
    expect(ld.width).toEqual({ "@type": "QuantitativeValue", value: 60, unitCode: "CMT" });
    expect(ld.offers).toMatchObject({
      "@type": "Offer",
      price: "450.00",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      shippingDetails: { shippingRate: { value: "60.00", currency: "EUR" } },
      hasMerchantReturnPolicy: { merchantReturnDays: 14 },
    });
    expect(ld.description).toBe("Une œuvre forte.");
  });

  it("réservée → LimitedAvailability, vendue → SoldOut, formats → AggregateOffer", () => {
    expect(artworkJsonLd(artwork({ status: "reserved" }), opts).offers.availability).toBe(
      "https://schema.org/LimitedAvailability",
    );
    expect(artworkJsonLd(artwork({ status: "sold" }), opts).offers.availability).toBe(
      "https://schema.org/SoldOut",
    );
    const variants = [
      { id: "v1", label: "24 × 36 cm", priceCents: 6_000, widthCm: 24, heightCm: 36, finish: null },
      {
        id: "v2",
        label: "60 × 90 cm",
        priceCents: 36_000,
        widthCm: 60,
        heightCm: 90,
        finish: null,
      },
    ];
    const offers = artworkJsonLd(artwork({ kind: "edition", variants }), opts).offers;
    expect(offers).toMatchObject({
      "@type": "AggregateOffer",
      lowPrice: "60.00",
      highPrice: "360.00",
      offerCount: 2,
    });
  });

  it("sérialisation sûre dans <script>", () => {
    const s = jsonLdString({ name: "</script><script>alert(1)</script>" });
    expect(s).not.toContain("</script>");
    expect(JSON.parse(s).name).toBe("</script><script>alert(1)</script>");
  });
});

it("message WhatsApp prérempli avec titre, artiste, référence et lien", () => {
  expect(whatsappMessage(artwork(), "https://art-eclat.fr/oeuvres/x")).toBe(
    "Bonjour, je suis intéressé(e) par l'œuvre « Masque à gaz » de MISS FUCK (réf. N11096-TA-60x60-U) : https://art-eclat.fr/oeuvres/x",
  );
});
