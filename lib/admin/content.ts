import { cleanHtml } from "./html";

/**
 * Nettoyage du contenu JSON saisi dans l'admin (accueil, menus) avant enregistrement :
 * - liens (`href`) : adresse du site (« /… »), https://, mailto: ou tel: — sinon retirés ;
 * - images (`image`, `image_mobile`, `background`) : chemins du bucket `site` uniquement ;
 * - champs `html` : HTML assaini ;
 * - chaînes vides retirées, textes tronqués à 5 000 caractères.
 */
const SAFE_HREF = /^(\/(?!\/)|https:\/\/|mailto:|tel:)/i;
const IMAGE_KEYS = new Set(["image", "image_mobile", "background"]);

export function sanitizeContent(value: unknown, key = ""): unknown {
  if (Array.isArray(value)) {
    return value.map((v) => sanitizeContent(v, key)).filter((v) => v !== undefined);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      const clean = sanitizeContent(v, k);
      if (clean !== undefined) out[k] = clean;
    }
    return out;
  }
  if (typeof value === "string") {
    const s = value.trim().slice(0, 5000);
    if (!s) return undefined;
    if (key === "href") return SAFE_HREF.test(s) ? s : undefined;
    if (IMAGE_KEYS.has(key)) return /^site\/[\w./-]+$/.test(s) && !s.includes("..") ? s : undefined;
    if (key === "html") return cleanHtml(s) ?? undefined;
    return s;
  }
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean" || value === null) return value;
  return undefined;
}

/** Lecture du champ caché JSON d'un éditeur structuré ; null si invalide ou trop gros. */
export function parseContent(raw: string): Record<string, unknown> | null {
  if (raw.length > 300_000) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    return sanitizeContent(v) as Record<string, unknown>;
  } catch {
    return null;
  }
}
