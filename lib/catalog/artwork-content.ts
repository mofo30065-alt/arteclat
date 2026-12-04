/**
 * Contenu de la fiche œuvre (spec 10) calculé à partir des données : résumé structuré, état de
 * disponibilité, caractéristiques, recommandations, données structurées. Module pur, testé dans
 * tests/unit/artwork-content.test.ts.
 */
import { formatDimensions } from "./card";
import type { CatalogItem } from "./collection";
import { SIZES, type Kind, type Orientation, type Size } from "./filters";

export type ArtworkImage = {
  path: string;
  width: number;
  height: number;
  alt: string;
  inSitu: boolean;
};

export type ArtworkVariant = {
  id: string;
  label: string;
  priceCents: number;
  widthCm: number | null;
  heightCm: number | null;
  finish: string | null;
};

export type DiscoverLink = { label: string; href: string };

export type ArtworkDetail = {
  id: string;
  slug: string;
  title: string;
  kind: Kind;
  editionSize: number | null;
  editionNumber: string | null;
  stock: number;
  typeLabel: string | null;
  technique: string | null;
  support: string | null;
  signature: string | null;
  colors: string[];
  style: string | null;
  subject: string | null;
  widthCm: number | null;
  heightCm: number | null;
  depthCm: number | null;
  format: Size | null;
  orientation: Orientation | null;
  priceCents: number;
  compareAtCents: number | null;
  reference: string | null;
  certificateNumber: string | null;
  descriptionHtml: string | null;
  accordions: { title: string; html: string }[];
  status: "available" | "reserved" | "sold";
  reservedUntil: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  artist: {
    id: string;
    name: string;
    slug: string;
    bioHtml: string | null;
    /** Collection de l'artiste (page « artiste » de la boutique), si elle existe. */
    href: string | null;
  };
  catalogue: { name: string; slug: string } | null;
  images: ArtworkImage[];
  variants: ArtworkVariant[];
  /** Liens « À découvrir aussi » : styles, format, artiste. */
  discover: DiscoverLink[];
};

const cm = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** « 60 × 60 cm », ou « 60 × 60 × 4 cm » avec la profondeur (sculptures, toiles épaisses). */
export function artworkDimensions(a: Pick<ArtworkDetail, "widthCm" | "heightCm" | "depthCm">) {
  if (!a.widthCm || !a.heightCm) return null;
  if (!a.depthCm) return formatDimensions(a.widthCm, a.heightCm) ?? null;
  return `${cm.format(a.widthCm)} × ${cm.format(a.heightCm)} × ${cm.format(a.depthCm)} cm`;
}

/** « moyen format ». */
export function formatLabel(format: Size | null): string | null {
  return SIZES.find((s) => s.value === format)?.label.toLowerCase() ?? null;
}

/** « street-art » → « street art ». */
function humanize(value: string | null): string | null {
  return value ? value.replace(/-/g, " ").trim() : null;
}

/** 1re ligne du résumé : « Œuvre originale · Pièce unique » ou « Édition limitée à 30 exemplaires ». */
export function editionLine(
  a: Pick<ArtworkDetail, "kind" | "editionSize" | "variants" | "signature">,
): string {
  if (a.kind === "unique") return "Œuvre originale · Pièce unique";
  let line = a.editionSize ? `Édition limitée à ${a.editionSize} exemplaires` : "Édition limitée";
  if (a.editionSize && a.variants.length) line += ", tous formats confondus";
  if (a.signature) line += " · signée";
  return line;
}

/** « Aérosol, acrylique, pochoir sur toile sur châssis ». */
export function techniqueLine(a: Pick<ArtworkDetail, "technique" | "support">): string | null {
  const technique = a.technique?.trim() || null;
  const support = a.support?.trim() || null;
  if (technique && support) return `${technique} sur ${support.toLowerCase()}`;
  return technique ?? support;
}

/** Points du résumé structuré (10.1, point 5). */
export function summaryBullets(a: ArtworkDetail): string[] {
  const out: string[] = [];
  const dims = artworkDimensions(a);
  if (a.variants.length) out.push(`Formats : ${a.variants.length} formats de tirage au choix`);
  else if (dims) out.push(`Dimensions : ${dims}`);
  const format = formatLabel(a.format);
  if (format && !a.variants.length) out.push(`Format : ${format}`);
  if (a.signature) out.push(`Signature : ${a.signature.toLowerCase()}`);
  out.push("Certificat d'authenticité délivré par Art Éclat");
  return out;
}

/** « Tableau – pièce unique », « Photographie – édition limitée à 30 exemplaires ». */
export function typeDescription(a: Pick<ArtworkDetail, "typeLabel" | "kind" | "editionSize">) {
  const kind =
    a.kind === "unique"
      ? "pièce unique"
      : a.editionSize
        ? `édition limitée à ${a.editionSize} exemplaires`
        : "édition limitée";
  return a.typeLabel ? `${a.typeLabel} – ${kind}` : kind.charAt(0).toUpperCase() + kind.slice(1);
}

/** Liste « Caractéristiques & style », reconstruite à partir des champs (D16, D42). */
export function characteristics(a: ArtworkDetail): { label: string; value: string }[] {
  const rows: [string, string | null][] = [
    ["Artiste", a.artist.name],
    ["Titre", a.title],
    ["Type", typeDescription(a)],
    ["Style", humanize(a.style)],
    ["Sujet", a.subject ? a.subject.charAt(0) + a.subject.slice(1).toLowerCase() : null],
    ["Technique", a.technique],
    ["Support", a.support],
    [
      a.variants.length ? "Formats" : "Dimensions",
      a.variants.length ? a.variants.map((v) => v.label).join(" · ") : artworkDimensions(a),
    ],
    ["Couleurs", a.colors.length ? a.colors.join(", ") : null],
    ["Format", a.variants.length ? null : formatLabel(a.format)],
    ["Signature", a.signature],
    ["Référence", a.reference],
  ];
  return rows.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}

/** Texte « À propos de l'œuvre » : la description, sinon l'accordéon importé du même nom. */
export function aboutHtml(a: Pick<ArtworkDetail, "descriptionHtml" | "accordions">) {
  const fromDescription = a.descriptionHtml?.trim();
  if (fromDescription) return fromDescription;
  return a.accordions.find((x) => /^à propos de l.œuvre$/i.test(x.title))?.html.trim() || null;
}

// ---------------------------------------------------------------------------
// Disponibilité
// ---------------------------------------------------------------------------

const shortDate = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "Europe/Paris",
});

/** « 10/12 » (heure de Paris). */
export function formatShortDate(iso: string): string {
  return shortDate.format(new Date(iso));
}

export type Availability =
  { state: "available" } | { state: "reserved"; until: string | null } | { state: "sold" };

export function availability(
  a: Pick<ArtworkDetail, "status" | "reservedUntil" | "stock">,
): Availability {
  if (a.status === "sold") return { state: "sold" } as const;
  if (a.status === "reserved" || a.stock < 1) {
    return {
      state: "reserved",
      until: a.reservedUntil ? formatShortDate(a.reservedUntil) : null,
    } as const;
  }
  return { state: "available" };
}

/** Quantité maximale commandable : 1 pour une pièce unique, le stock pour une édition (max 10). */
export function maxQuantity(a: Pick<ArtworkDetail, "kind" | "stock" | "status">): number {
  if (a.status !== "available") return 0;
  return a.kind === "unique" ? Math.min(1, a.stock) : Math.max(0, Math.min(10, a.stock));
}

// ---------------------------------------------------------------------------
// Recommandations (10.2)
// ---------------------------------------------------------------------------

/** Autres œuvres disponibles du même artiste, les plus récentes d'abord. */
export function sameArtist(current: { slug: string; artist: string }, catalog: CatalogItem[]) {
  return catalog
    .filter(
      (i) => i.artist === current.artist && i.slug !== current.slug && i.status === "available",
    )
    .sort((a, b) => b.publishedAt - a.publishedAt || a.slug.localeCompare(b.slug));
}

/**
 * « Vous aimerez aussi » : même catalogue, même style, gamme de prix ± 40 %.
 * Chaque critère rapporte des points ; les œuvres du même artiste (déjà montrées au-dessus) sont
 * exclues. Les ex aequo sont départagés par la proximité de prix.
 */
export function similarArtworks(current: CatalogItem, catalog: CatalogItem[], max = 12) {
  const low = current.priceCents * 0.6;
  const high = current.priceCents * 1.4;
  const scored = catalog
    .filter(
      (i) => i.slug !== current.slug && i.artist !== current.artist && i.status === "available",
    )
    .map((i) => {
      let score = 0;
      if (i.catalogueId === current.catalogueId) score += 3;
      if (i.styles.some((s) => current.styles.includes(s))) score += 2;
      if (i.priceCents >= low && i.priceCents <= high) score += 2;
      if (i.size && i.size === current.size) score += 1;
      const distance = Math.abs(Math.log((i.priceCents + 1) / (current.priceCents + 1)));
      return { i, score, distance };
    })
    .filter((x) => x.score >= 3)
    .sort(
      (a, b) => b.score - a.score || a.distance - b.distance || a.i.slug.localeCompare(b.i.slug),
    );

  // Au plus 2 œuvres par artiste, pour varier la sélection.
  const perArtist = new Map<string, number>();
  const out: CatalogItem[] = [];
  for (const { i } of scored) {
    const n = perArtist.get(i.artist) ?? 0;
    if (n >= 2) continue;
    perArtist.set(i.artist, n + 1);
    out.push(i);
    if (out.length >= max) break;
  }
  return out;
}

// ---------------------------------------------------------------------------
// WhatsApp et données structurées
// ---------------------------------------------------------------------------

/** Message prérempli « Une question sur cette œuvre ? » (10.1, point 12). */
export function whatsappMessage(
  a: Pick<ArtworkDetail, "title" | "reference" | "artist">,
  url: string,
) {
  const ref = a.reference ? ` (réf. ${a.reference})` : "";
  return `Bonjour, je suis intéressé(e) par l'œuvre « ${a.title} » de ${a.artist.name}${ref} : ${url}`;
}

/** Texte brut (description JSON-LD, méta-description). */
export function plainText(html: string | null, max = 300): string {
  if (!html) return "";
  const text = html
    .replace(/<\/(p|li|h\d)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;|&rsquo;/g, "’")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

const euros = (cents: number) => (cents / 100).toFixed(2);

/**
 * JSON-LD `Product` + `VisualArtwork` (10.4). `imageUrl` transforme un chemin d'image en URL publique.
 */
export function artworkJsonLd(
  a: ArtworkDetail,
  opts: {
    url: string;
    imageUrl: (path: string) => string;
    shippingCents: number;
    withdrawalDays: number;
  },
) {
  const availabilityUrl = {
    available: "https://schema.org/InStock",
    reserved: "https://schema.org/LimitedAvailability",
    sold: "https://schema.org/SoldOut",
  }[a.status];

  const shippingDetails = {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: euros(opts.shippingCents), currency: "EUR" },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "FR" },
  };
  const returnPolicy = {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "FR",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: opts.withdrawalDays,
    returnMethod: "https://schema.org/ReturnByMail",
  };
  const prices = a.variants.length ? a.variants.map((v) => v.priceCents) : [a.priceCents];

  const offers =
    a.variants.length > 1
      ? {
          "@type": "AggregateOffer",
          priceCurrency: "EUR",
          lowPrice: euros(Math.min(...prices)),
          highPrice: euros(Math.max(...prices)),
          offerCount: a.variants.length,
          availability: availabilityUrl,
          url: opts.url,
          offers: a.variants.map((v) => ({
            "@type": "Offer",
            name: v.label,
            price: euros(v.priceCents),
            priceCurrency: "EUR",
            availability: availabilityUrl,
            itemCondition: "https://schema.org/NewCondition",
            shippingDetails,
            hasMerchantReturnPolicy: returnPolicy,
          })),
        }
      : {
          "@type": "Offer",
          price: euros(prices[0]!),
          priceCurrency: "EUR",
          availability: availabilityUrl,
          itemCondition: "https://schema.org/NewCondition",
          url: opts.url,
          seller: { "@type": "Organization", name: "Art Éclat" },
          shippingDetails,
          hasMerchantReturnPolicy: returnPolicy,
        };

  const description =
    a.seoDescription ||
    plainText(aboutHtml(a), 500) ||
    [typeDescription(a), techniqueLine(a), artworkDimensions(a)].filter(Boolean).join(", ");

  const size = (value: number | null) =>
    value ? { "@type": "QuantitativeValue", value, unitCode: "CMT" } : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    additionalType: "https://schema.org/VisualArtwork",
    name: a.title,
    url: opts.url,
    image: a.images.map((i) => opts.imageUrl(i.path)),
    description,
    sku: a.reference ?? a.slug,
    brand: { "@type": "Brand", name: a.artist.name },
    category: a.typeLabel ?? undefined,
    artform: a.typeLabel ?? undefined,
    artMedium: a.technique ?? undefined,
    artworkSurface: a.support ?? undefined,
    width: a.variants.length ? undefined : size(a.widthCm),
    height: a.variants.length ? undefined : size(a.heightCm),
    offers,
  };
}

/** Sérialisation sûre dans une balise <script> (pas de « </script> » possible). */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replaceAll(String.fromCharCode(0x2028), "\\u2028")
    .replaceAll(String.fromCharCode(0x2029), "\\u2029");
}
