/**
 * Analyse des fiches d'œuvres du partenaire (ressources/catalogues/*\/*\/fiche.json).
 * Fonctions pures, sans accès disque ni réseau : testées dans tests/unit/import-fiche.test.ts.
 * Règles : cahier des charges, sections 18.1, 18.3 et 18.4 ; décisions D14 à D18.
 */

export type FichePhoto = { fichier: string; largeur?: number; hauteur?: number; source?: string };
export type FicheVariante = { titre: string; prix: string; sku?: string; disponible: boolean };
export type Fiche = {
  titre: string;
  artiste: string;
  type: string;
  prix: string;
  prix_barre: string | null;
  disponible: string;
  reference: string;
  catalogue: string;
  tags: string[];
  url: string;
  description_html: string;
  description_texte: string;
  photos: FichePhoto[];
  variantes: FicheVariante[];
};

export type Format = "petit" | "moyen" | "grand" | "tres-grand";
export type Orientation = "portrait" | "paysage" | "carre";
export type Accordion = { title: string; html: string };
export type PrintFormat = {
  label: string;
  width_cm: number;
  height_cm: number;
  finish: string | null;
  price_cents: number;
  sku: string | null;
  enabled: boolean;
};

export type ParsedArtwork = {
  title: string;
  artistName: string;
  typeLabel: string;
  kind: "unique" | "edition";
  editionSize: number | null;
  editionNumber: string | null;
  stock: number;
  status: "available" | "sold";
  technique: string | null;
  support: string | null;
  signature: string | null;
  style: string | null;
  subject: string | null;
  colors: string[];
  widthCm: number | null;
  heightCm: number | null;
  depthCm: number | null;
  format: Format | null;
  orientation: Orientation | null;
  priceCents: number;
  compareAtCents: number | null;
  reference: string | null;
  descriptionHtml: string | null;
  accordions: Accordion[];
  artistBioHtml: string | null;
  tags: string[];
  hasInSituPhoto: boolean;
  printFormats: PrintFormat[];
  /** Points à vérifier par le propriétaire (repris dans le rapport d'import). */
  warnings: string[];
};

// ---------------------------------------------------------------------------
// Texte
// ---------------------------------------------------------------------------

export function stripAccents(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function slugify(s: string): string {
  return stripAccents(s)
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/&/g, " et ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Clé de rapprochement des artistes : majuscules, sans accents, espaces réduits. */
export function normalizeArtistName(name: string): string {
  return stripAccents(name).toUpperCase().replace(/\s+/g, " ").trim();
}

/** Première lettre en majuscule, le reste inchangé (l'affichage passe en capitales en CSS). */
export function capitalizeFirst(s: string): string {
  const t = s.trim().replace(/\s+/g, " ");
  return t.charAt(0).toLocaleUpperCase("fr-FR") + t.slice(1);
}

/** « 450.00 » → 45000. */
export function priceToCents(prix: string | null | undefined): number | null {
  if (prix == null || prix === "") return null;
  const n = Number(String(prix).replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

function toNumber(s: string): number {
  return Number(s.replace(",", "."));
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&#8217;/g, "’")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

// Petit dictionnaire de casse et d'accents pour la technique et le support (18.3).
const WORD_FIXES: Record<string, string> = {
  chassis: "châssis",
  aerosol: "aérosol",
  metal: "métal",
  acrylique: "acrylique",
  serigraphie: "sérigraphie",
  lithographie: "lithographie",
  gravure: "gravure",
  linogravure: "linogravure",
  medium: "médium",
  mixte: "mixte",
  plexiglas: "plexiglas",
  numerique: "numérique",
  cere: "céré",
  resine: "résine",
  ceramique: "céramique",
  pastel: "pastel",
  encre: "encre",
  huile: "huile",
  papier: "papier",
  toile: "toile",
  bois: "bois",
  carton: "carton",
  aluminium: "aluminium",
  verre: "verre",
  beton: "béton",
  platre: "plâtre",
  dore: "doré",
  feutre: "feutre",
  creme: "crème",
  epoxy: "époxy",
  techniques: "techniques",
  technique: "technique",
  photographique: "photographique",
  impression: "impression",
  pigmentaire: "pigmentaire",
  sur: "sur",
  et: "et",
  japonais: "japonais",
  canson: "Canson",
  arches: "Arches",
  rives: "Rives",
  posca: "Posca",
};

/**
 * Normalise « AEROSOL, ACRYLIQUE, pochoir » en « Aérosol, acrylique, pochoir ».
 * Ne change la casse que si le texte est entièrement en capitales ou si le mot est connu.
 */
export function normalizeCase(s: string | null): string | null {
  if (!s) return null;
  const t = s
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .trim()
    .replace(/[.,;:]+$/, "");
  // « 0 » : valeur vide du site d'origine.
  if (!t || /^0$/.test(t)) return null;
  const words = t.split(/(\s+|,|-|\/|\(|\))/);
  const out = words
    .map((w) => {
      if (!/[A-Za-zÀ-ÿ]/.test(w)) return w;
      const key = stripAccents(w).toLowerCase();
      if (WORD_FIXES[key]) return WORD_FIXES[key];
      // Mot en capitales (ou sans casse particulière) : passé en minuscules.
      if (w === w.toUpperCase()) return w.toLowerCase();
      return w;
    })
    .join("");
  return capitalizeFirst(out);
}

// ---------------------------------------------------------------------------
// HTML : listes « Caractéristiques & style » et accordéons
// ---------------------------------------------------------------------------

/** Lit les lignes « <strong>Clé</strong> : valeur » du bloc Caractéristiques. */
export function readCharacteristics(html: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of html.matchAll(/<li>\s*<strong>([^<]+)<\/strong>\s*:\s*([^<]*)<\/li>/g)) {
    const key = stripAccents(decodeEntities(m[1])).toLowerCase().trim();
    const value = decodeEntities(m[2]).replace(/\s+/g, " ").trim();
    if (value && !(key in out)) out[key] = value;
  }
  return out;
}

/** Extrait les blocs <details><summary>Titre</summary>contenu</details>. */
export function readDetails(html: string): Accordion[] {
  const out: Accordion[] = [];
  for (const m of html.matchAll(
    /<details[^>]*>\s*<summary[^>]*>\s*<strong>([\s\S]*?)<\/strong>[\s\S]*?<\/summary>([\s\S]*?)<\/details>/g,
  )) {
    out.push({ title: stripTags(m[1]), html: m[2] });
  }
  return out;
}

const GALLERY_CLAUSE =
  /,?\s*(?:et\s+)?(?:est\s+|sont\s+)?(?:actuellement\s+)?(?:disponibles?|visibles?|expos[ée]e?s?|présentée?s?|proposée?s?|à découvrir)\s+(?:à|en|dans|par|chez|sur)\s+(?:la\s+|notre\s+|nos\s+|l[’']\s*)?(?:galeries?|espace)[^.;!?]*/gi;
const GALLERY_WORDS =
  /art\s*g[ée]n[ée]ration|galerie d[’']art de (?:paris|lyon)|67 rue de la verrerie|quai saint[- ]vincent|en galerie|nos galeries|notre galerie|retrait|90 jours|bourse des [ée]changes/i;

/**
 * Nettoie le HTML d'un accordéon : retire les styles, les liens vers le site partenaire,
 * les mentions de galerie physique (D16) ; « Art Génération » devient « Art Éclat »
 * uniquement dans les phrases sur le certificat et la livraison.
 */
export function cleanAccordionHtml(html: string): string {
  const paragraphs: string[] = [];
  // On ne garde que les paragraphes et les listes, sans attributs.
  for (const m of html.matchAll(/<(p|ul)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const tag = m[1];
    const inner = m[2];
    if (tag === "ul") {
      const items = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)]
        .map((li) => cleanInline(li[1]))
        .filter((li): li is string => !!li);
      if (items.length) paragraphs.push(`<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`);
      continue;
    }
    const text = stripTags(inner);
    if (/^À découvrir aussi/i.test(text)) continue; // liens vers des collections du partenaire
    const sentences = cleanSentences(inner);
    if (sentences) paragraphs.push(`<p>${sentences}</p>`);
  }
  return paragraphs.join("");
}

function cleanInline(html: string): string | null {
  const keepStrong = html
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/g, "$1")
    .replace(/<(?!\/?(strong|em|br)\b)[^>]+>/g, "")
    .replace(/<(strong|em)\b[^>]*>/g, "<$1>")
    .replace(/<br\s*\/?>/g, " ");
  const t = decodeEntities(keepStrong).replace(/\s+/g, " ").trim();
  if (!t || GALLERY_WORDS.test(stripTags(t))) {
    return certificateSentence(t);
  }
  return t;
}

/** Garde la phrase si elle parle du certificat ou de la livraison, en remplaçant la marque. */
function certificateSentence(t: string): string | null {
  if (!t) return null;
  if (/certificat|livraison|livr[ée]/i.test(t) && !/galerie|retrait|90 jours|bourse/i.test(t)) {
    return t.replace(/Art\s*G[ée]n[ée]ration/g, "Art Éclat");
  }
  return null;
}

/** Remplace provisoirement un point interne (décimale, sigle) pendant le découpage en phrases. */
const DOT = "";

function cleanSentences(innerHtml: string): string | null {
  const inline = innerHtml
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/g, "$1")
    .replace(/<(?!\/?(strong|em)\b)[^>]+>/g, " ")
    .replace(/<(strong|em)\b[^>]*>/g, "<$1>");
  // Les décimales (« 18.0 × 24.0 cm », « Sci.Fi ») ne coupent pas les phrases.
  const text = decodeEntities(inline)
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(\S)\.(?=\S)/g, `$1${DOT}`);
  const sentences = text.match(/[^.!?]+[.!?…]*(?:\s+|$)/g) ?? [];
  const kept: string[] = [];
  for (const piece of sentences) {
    const raw = piece.split(DOT).join(".");
    // Phrase tronquée dans la fiche d'origine (pas de ponctuation finale) : retirée.
    if (!/[.!?…»)]\s*$/.test(raw.trim())) continue;
    let s = raw.trim().replace(GALLERY_CLAUSE, "");
    // Une galerie retirée au milieu d'une phrase la laisse sans fin : on la retire aussi.
    if (!/[.!?…»)]$/.test(s.replace(/<\/(strong|em)>$/, ""))) continue;
    s = s.replace(/\s+([.,;!?])/g, "$1").trim();
    if (!s || /^[.,;:!?]+$/.test(s)) continue;
    if (GALLERY_WORDS.test(s)) {
      const c = certificateSentence(s);
      if (c) kept.push(c);
      continue;
    }
    kept.push(s);
  }
  const out = kept.join(" ").trim();
  return out || null;
}

// ---------------------------------------------------------------------------
// Description texte (18.3)
// ---------------------------------------------------------------------------

export function parseDimensions(text: string): {
  width: number;
  height: number;
  depth: number | null;
} | null {
  const m = text.match(
    /Dimensions\s*:\s*([\d.,]+)\s*(?:cm)?\s*[×xX]\s*([\d.,]+)(?:\s*(?:cm)?\s*[×xX]\s*([\d.,]+))?\s*cm/i,
  );
  if (!m) return null;
  const width = toNumber(m[1]);
  const height = toNumber(m[2]);
  const depth = m[3] ? toNumber(m[3]) : null;
  if (!(width > 0) || !(height > 0)) return null;
  return { width, height, depth: depth && depth > 0 ? depth : null };
}

export function parseFormatLabel(label: string | null | undefined): Format | null {
  if (!label) return null;
  const s = stripAccents(label).toLowerCase();
  if (/tres[\s-]*grand/.test(s)) return "tres-grand";
  if (/grand/.test(s)) return "grand";
  if (/moyen/.test(s)) return "moyen";
  if (/petit/.test(s)) return "petit";
  return null;
}

export function formatFromTags(tags: string[]): Format | null {
  for (const t of tags) {
    const m = t.match(/^format-(petit|moyen|grand|tres-grand)$/);
    if (m) return m[1] as Format;
  }
  return null;
}

export function orientationOf(width: number | null, height: number | null): Orientation | null {
  if (!width || !height) return null;
  const r = width / height;
  if (r > 1.1) return "paysage";
  if (r < 0.9) return "portrait";
  return "carre";
}

/** Technique et support : « AEROSOL, pochoir sur TOILE SUR CHASSIS ». */
export function splitTechniqueSupport(line: string): {
  technique: string | null;
  support: string | null;
} {
  let l = line.replace(/\s+/g, " ").trim();
  // Format ancien : « Dessin Pièce unique: TECHNIQUE MIXTE, sur PAPIER. Encadré. »
  const colon = l.match(/^[^:]*(?:pi[èe]ce unique|exemplaires?|[ée]dition[^:]*)\s*:\s*(.+)$/i);
  if (colon) l = colon[1];
  l = l.replace(/\.\s.*$/, "").replace(/\.$/, "");
  // Séparateur : « sur » en minuscules (le support peut contenir « SUR » en capitales).
  let idx = l.search(/,?\s+sur\s+/);
  if (idx < 0) {
    const lower = l.toLowerCase();
    const last = lower.lastIndexOf(" sur ");
    idx = last;
  }
  if (idx < 0) return { technique: normalizeCase(l), support: null };
  const technique = l.slice(0, idx).replace(/,\s*$/, "");
  const support = l.slice(idx).replace(/^,?\s+sur\s+/i, "");
  return { technique: normalizeCase(technique), support: normalizeCase(support) };
}

// ---------------------------------------------------------------------------
// Variantes : formats de tirage et exemplaires numérotés (D14, D15)
// ---------------------------------------------------------------------------

const NUMBERED = /^(\d+)\s*\/\s*(\d+)\b/;
const PRINT_FORMAT = /^(\d+(?:[.,]\d+)?)\s*cm\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*cm\s*(.*)$/i;

export function readVariants(variantes: FicheVariante[]): {
  printFormats: PrintFormat[];
  numbered: { number: string; total: number; available: boolean }[];
} {
  const printFormats: PrintFormat[] = [];
  const numbered: { number: string; total: number; available: boolean }[] = [];
  for (const v of variantes) {
    const titre = v.titre.trim();
    const n = titre.match(NUMBERED);
    if (n) {
      numbered.push({ number: `${n[1]}/${n[2]}`, total: Number(n[2]), available: v.disponible });
      continue;
    }
    const f = titre.match(PRINT_FORMAT);
    if (f) {
      const width = toNumber(f[1]);
      const height = toNumber(f[2]);
      const finish = f[3].trim().toLowerCase() || null;
      const label =
        `${formatCm(width)} × ${formatCm(height)} cm` + (finish ? `, tirage sur ${finish}` : "");
      printFormats.push({
        label,
        width_cm: width,
        height_cm: height,
        finish,
        price_cents: priceToCents(v.prix) ?? 0,
        sku: v.sku || null,
        enabled: v.disponible,
      });
    }
  }
  printFormats.sort((a, b) => a.price_cents - b.price_cents || a.width_cm - b.width_cm);
  return { printFormats, numbered };
}

function formatCm(n: number): string {
  return String(n).replace(".", ",");
}

// ---------------------------------------------------------------------------
// Tags (18.4)
// ---------------------------------------------------------------------------

/** Tags techniques du site partenaire, sans intérêt pour la recherche. */
const NOISE_TAGS = /^(seo-|sans-mise-en-situation$|exclu web$|recherche$|paris$|lyon$|galerie )/i;

export function cleanTags(tags: string[]): string[] {
  const out = new Set<string>();
  for (const t of tags) {
    if (NOISE_TAGS.test(t.trim())) continue;
    out.add(t.trim().toLowerCase().replace(/\s+/g, " "));
  }
  return [...out].sort();
}

function tagValues(tags: string[], prefix: string): string[] {
  const out: string[] = [];
  for (const t of tags) {
    const m = t.match(new RegExp(`^${prefix}[:-](.+)$`, "i"));
    if (m) out.push(m[1].trim());
  }
  return out;
}

export function normalizeColor(c: string): string | null {
  const s = stripAccents(c).toLowerCase().replace(/\s+/g, " ").trim();
  if (!s) return null;
  if (/^multi ?couleurs?$|^multicolore?s?$/.test(s)) return "multicolore";
  if (s === "noir et blanc") return "noir et blanc";
  return c.toLowerCase().replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------
// Fiche complète
// ---------------------------------------------------------------------------

const TYPE_LABELS: Record<string, string> = {
  tableau: "Tableau",
  sculpture: "Sculpture",
  "edition d'art": "Édition d'art",
  "editions d'art": "Édition d'art",
  dessin: "Dessin",
  photographie: "Photographie",
  photo: "Photographie",
};

export function parseFiche(fiche: Fiche): ParsedArtwork {
  const warnings: string[] = [];
  const text = fiche.description_texte ?? "";
  const html = fiche.description_html ?? "";
  const carac = readCharacteristics(html);
  const tags = fiche.tags ?? [];

  const typeLabel =
    TYPE_LABELS[stripAccents(fiche.type).toLowerCase().replace(/’/g, "'").trim()] ??
    capitalizeFirst(fiche.type);

  // Variantes
  const { printFormats, numbered } = readVariants(fiche.variantes ?? []);
  const availableNumbers = numbered.filter((n) => n.available);

  // Type d'œuvre : un tirage numéroté ou un nombre d'exemplaires l'emporte sur « Pièce unique »,
  // présent à tort dans certaines fiches anciennes (D15).
  const sizeFromText = text.match(/(\d+)\s*exemplaires/i);
  const refNumber = fiche.reference?.match(/(\d+)\s*\/\s*(\d+)\s*$/);
  const isEditionText = /[ée]dition limit[ée]e|tirage limit[ée]/i.test(text) || !!sizeFromText;
  const isEdition =
    numbered.length > 0 ||
    printFormats.length > 0 ||
    isEditionText ||
    (!!refNumber && Number(refNumber[2]) > 1) ||
    (!/pi[èe]ce unique/i.test(text) && /^(Édition d'art|Photographie)$/.test(typeLabel));
  const kind: "unique" | "edition" = isEdition ? "edition" : "unique";

  let editionSize: number | null = null;
  if (kind === "edition") {
    editionSize =
      (sizeFromText ? Number(sizeFromText[1]) : null) ??
      numbered[0]?.total ??
      (refNumber ? Number(refNumber[2]) : null);
    if (!editionSize) warnings.push("édition : nombre d'exemplaires introuvable");
  }

  const disponible = /^oui/i.test(fiche.disponible.trim());
  let stock: number;
  let editionNumber: string | null = null;
  if (kind === "unique") {
    stock = disponible ? 1 : 0;
    const n = text.match(/n°\s*(\d+\s*\/\s*\d+)/i);
    if (n) editionNumber = n[1].replace(/\s+/g, "");
  } else {
    stock = availableNumbers.length;
    if (availableNumbers.length === 1) editionNumber = availableNumbers[0].number;
    else if (!numbered.length && refNumber) editionNumber = `${refNumber[1]}/${refNumber[2]}`;
    if (disponible && stock === 0) {
      stock = 1;
      if (numbered.length) {
        warnings.push(
          "édition indiquée disponible mais aucun exemplaire numéroté disponible : stock mis à 1",
        );
      }
    }
    if (!disponible) stock = 0;
    if (printFormats.length) {
      warnings.push(
        `photographie en ${printFormats.length} formats : stock partagé = ${stock} exemplaire(s) (à vérifier)`,
      );
    }
  }
  if (editionSize && stock > editionSize) stock = editionSize;
  if (kind === "unique" && fiche.variantes.length > 1) {
    warnings.push(`pièce unique avec ${fiche.variantes.length} variantes dans la fiche d'origine`);
  }

  // Technique / support : liste Caractéristiques, sinon 2e ligne de la description.
  let technique = normalizeCase(carac["technique"] ?? null);
  let support = normalizeCase(carac["support"] ?? null);
  if (!technique || !support) {
    const lines = text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const candidate =
      lines.find((l) => /pi[èe]ce unique\s*:|exemplaires\s*:/i.test(l)) ??
      (lines[1] && !/^[▪•]|Dimensions|Format|Signature|Visible/i.test(lines[1]) ? lines[1] : null);
    if (candidate) {
      const split = splitTechniqueSupport(candidate);
      technique = technique ?? split.technique;
      support = support ?? split.support;
    }
  }

  // Dimensions : texte, sinon plus petit format de tirage.
  let dims =
    parseDimensions(text) ??
    (carac["dimensions"] ? parseDimensions(`Dimensions : ${carac["dimensions"]}`) : null);
  if (!dims && printFormats.length) {
    dims = { width: printFormats[0].width_cm, height: printFormats[0].height_cm, depth: null };
  }
  if (!dims) warnings.push("dimensions introuvables");

  const formatLabel = text.match(/Format\s*:\s*([^\n▪•]+)/i)?.[1] ?? carac["format"];
  const format = parseFormatLabel(formatLabel) ?? formatFromTags(tags);
  if (!format) warnings.push("format introuvable");

  const signatureRaw = text.match(/Signature\s*:\s*([^\n▪•]+)/i)?.[1] ?? carac["signature"] ?? null;
  const signature = signatureRaw ? capitalizeFirst(signatureRaw.replace(/[.\s]+$/, "")) : null;

  const style = carac["style"] ?? tagValues(tags, "style")[0] ?? null;
  const subjectList = carac["sujet"]
    ? carac["sujet"].split(",").map((s) => s.trim())
    : tagValues(tags, "sous-categorie");
  const subject = subjectList.length ? subjectList.join(", ") : null;
  const colorSource = carac["couleurs"]
    ? carac["couleurs"].split(",")
    : [...tagValues(tags, "couleur"), ...(text.match(/coloris ([^.]+)\./i)?.[1].split(",") ?? [])];
  const colors = [...new Set(colorSource.map(normalizeColor).filter((c): c is string => !!c))];

  // Accordéons (format récent) ou texte libre (format ancien).
  const artistName = fiche.artiste.replace(/\s+/g, " ").trim();
  const accordions: Accordion[] = [];
  let artistBioHtml: string | null = null;
  let descriptionHtml: string | null = null;
  for (const d of readDetails(html)) {
    const title = d.title.replace(/’/g, "'");
    let kept: string | null = null;
    if (/^À propos de l'œuvre/i.test(title)) kept = "À propos de l'œuvre";
    else if (/^Caractéristiques/i.test(title)) kept = "Caractéristiques & style";
    else if (/^Authenticité/i.test(title)) kept = "Authenticité & certificat";
    else if (/^À propos de /i.test(title)) kept = `À propos de ${artistName}`;
    if (!kept) continue; // « Livraison, échange & avantages », « Options de tirage » (D16)
    let cleaned = cleanAccordionHtml(d.html);
    if (kept === "Caractéristiques & style") {
      // La liste d'origine reprend les valeurs brutes (« TOILE SUR CHASSIS ») : on la
      // reconstruit à partir des champs normalisés et on garde le commentaire qui suit.
      cleaned =
        characteristicsList({
          artistName,
          typeLabel,
          kind,
          editionSize,
          style,
          subject,
          technique,
          support,
          dims,
          colors,
          format,
          signature,
        }) + cleaned.replace(/<ul>[\s\S]*?<\/ul>/g, "");
    }
    if (!cleaned) continue;
    accordions.push({ title: kept, html: cleaned });
    if (kept === "À propos de l'œuvre") descriptionHtml = cleaned;
    if (kept.startsWith("À propos de ") && kept !== "À propos de l'œuvre") artistBioHtml = cleaned;
  }
  if (!accordions.length) {
    descriptionHtml = legacyDescription(text);
    if (descriptionHtml) accordions.push({ title: "À propos de l'œuvre", html: descriptionHtml });
  }
  if (!accordions.some((a) => a.title === "Caractéristiques & style")) {
    const at = accordions[0]?.title === "À propos de l'œuvre" ? 1 : 0;
    accordions.splice(at, 0, {
      title: "Caractéristiques & style",
      html: characteristicsList({
        artistName,
        typeLabel,
        kind,
        editionSize,
        style,
        subject,
        technique,
        support,
        dims,
        colors,
        format,
        signature,
      }),
    });
  }

  const price = printFormats.length ? printFormats[0].price_cents : priceToCents(fiche.prix);
  if (price == null) warnings.push("prix illisible");

  return {
    title: capitalizeFirst(fiche.titre),
    artistName,
    typeLabel,
    kind,
    editionSize,
    editionNumber,
    stock,
    status: disponible && stock > 0 ? "available" : "sold",
    technique,
    support,
    signature,
    style,
    subject,
    colors,
    widthCm: dims?.width ?? null,
    heightCm: dims?.height ?? null,
    depthCm: dims?.depth ?? null,
    format,
    orientation: orientationOf(dims?.width ?? null, dims?.height ?? null),
    priceCents: price ?? 0,
    compareAtCents: priceToCents(fiche.prix_barre),
    reference: fiche.reference?.trim() || null,
    descriptionHtml,
    accordions,
    artistBioHtml,
    tags: cleanTags(tags),
    hasInSituPhoto: !tags.some((t) => t.trim() === "sans-mise-en-situation"),
    printFormats,
    warnings,
  };
}

const FORMAT_LABELS: Record<Format, string> = {
  petit: "Petit format",
  moyen: "Moyen format",
  grand: "Grand format",
  "tres-grand": "Très grand format",
};

function characteristicsList(f: {
  artistName: string;
  typeLabel: string;
  kind: "unique" | "edition";
  editionSize: number | null;
  style: string | null;
  subject: string | null;
  technique: string | null;
  support: string | null;
  dims: { width: number; height: number; depth: number | null } | null;
  colors: string[];
  format: Format | null;
  signature: string | null;
}): string {
  const nature =
    f.kind === "unique"
      ? "pièce unique"
      : f.editionSize
        ? `édition limitée à ${f.editionSize} exemplaires`
        : "édition";
  const rows: [string, string | null][] = [
    ["Artiste", f.artistName],
    ["Type", `${f.typeLabel} – ${nature}`],
    ["Style", f.style ? capitalizeFirst(f.style.replace(/-/g, " ")) : null],
    ["Sujet", f.subject ? capitalizeFirst(f.subject) : null],
    ["Technique", f.technique],
    ["Support", f.support],
    [
      "Dimensions",
      f.dims
        ? `${[f.dims.width, f.dims.height, f.dims.depth]
            .filter(Boolean)
            .map((n) => formatCm(n as number))
            .join(" × ")} cm`
        : null,
    ],
    ["Couleurs", f.colors.length ? capitalizeFirst(f.colors.join(", ")) : null],
    ["Format", f.format ? FORMAT_LABELS[f.format] : null],
    ["Signature", f.signature],
  ];
  const items = rows
    .filter((r): r is [string, string] => !!r[1])
    .map(([k, v]) => `<li><strong>${k}</strong> : ${escapeHtml(v)}</li>`);
  return `<ul>${items.join("")}</ul>`;
}

/** Phrase générée par le site d'origine, redondante avec les caractéristiques. */
const GENERATED_SENTENCE =
  /est une œuvre originale de .+, réalisée en .+(?:Format format-|dimensions)/i;

/** Format ancien : paragraphes libres après la liste à puces, sans mentions de galerie. */
function legacyDescription(text: string): string | null {
  const lines = text.split("\n").map((l) => l.trim());
  const visibleIdx = lines.findIndex((l) => /^Visible/i.test(l));
  const start = visibleIdx >= 0 ? visibleIdx + 1 : -1;
  if (start < 0) return null;
  const paragraphs = lines
    .slice(start)
    .filter((p) => p && !GENERATED_SENTENCE.test(p))
    .map((p) =>
      p
        .replace(/\s*Format format-[a-z-]+,?/gi, "")
        .replace(/\s*Format (petit|moyen|grand|très grand|tres grand) format,?/gi, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .map((p) => cleanSentences(escapeHtml(p)))
    .filter((p): p is string => !!p);
  return paragraphs.length ? paragraphs.map((p) => `<p>${p}</p>`).join("") : null;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Texte alternatif : « Titre – Artiste, type, dimensions » (+ « vue en situation »). */
export function altText(
  a: Pick<ParsedArtwork, "title" | "artistName" | "typeLabel" | "widthCm" | "heightCm" | "depthCm">,
  inSitu: boolean,
): string {
  const dims =
    a.widthCm && a.heightCm
      ? `${[a.widthCm, a.heightCm, a.depthCm]
          .filter(Boolean)
          .map((n) => formatCm(n as number))
          .join(" × ")} cm`
      : null;
  const base = [`${a.title} – ${a.artistName}`, a.typeLabel.toLowerCase(), dims]
    .filter(Boolean)
    .join(", ");
  return inSitu ? `${base}, vue en situation` : base;
}
