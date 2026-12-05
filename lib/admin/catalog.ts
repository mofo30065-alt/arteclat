/**
 * Règles du catalogue appliquées par l'administration (module pur, testé).
 */
export type Format = "petit" | "moyen" | "grand" | "tres-grand";
export type Orientation = "portrait" | "paysage" | "carre";

export const FORMAT_LABELS: Record<Format, string> = {
  petit: "Petit format",
  moyen: "Moyen format",
  grand: "Grand format",
  "tres-grand": "Très grand format",
};

export const ARTWORK_STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  available: "Disponible",
  reserved: "Réservée",
  sold: "Vendue",
  hidden: "Masquée",
};

/**
 * Format automatique d'après le plus grand côté (D66), seuils tirés des œuvres importées :
 * moins de 50 cm petit, moins de 90 cm moyen, moins de 130 cm grand, au-delà très grand.
 */
export function formatFromDimensions(width: number | null, height: number | null): Format | null {
  if (!width || !height) return null;
  const side = Math.max(width, height);
  if (side < 50) return "petit";
  if (side < 90) return "moyen";
  if (side < 130) return "grand";
  return "tres-grand";
}

/** Carré à 3 % près. */
export function orientationFromDimensions(
  width: number | null,
  height: number | null,
): Orientation | null {
  if (!width || !height) return null;
  if (Math.abs(width - height) / Math.max(width, height) <= 0.03) return "carre";
  return width > height ? "paysage" : "portrait";
}

/** Copie d'un slug libre : « mon-oeuvre » → « mon-oeuvre-copie », puis « -copie-2 »… */
export function copySlug(slug: string, taken: Set<string>): string {
  const base = `${slug.replace(/-copie(-\d+)?$/, "")}-copie`;
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

/**
 * Sélection manuelle d'une collection : une œuvre par ligne, slug ou adresse de la fiche
 * (« https://…/oeuvres/mon-oeuvre » → « mon-oeuvre »).
 */
export function slugsFromLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const l of lines) {
    const m = l.match(/\/oeuvres\/([a-z0-9-]+)/i);
    const slug = (m ? m[1]! : l).trim().toLowerCase().replace(/\/+$/, "");
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !out.includes(slug)) out.push(slug);
  }
  return out;
}
