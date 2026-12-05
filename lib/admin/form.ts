/**
 * Lecture des formulaires de l'administration. Module pur (testé) : chaînes nettoyées, montants
 * en euros → centimes, listes « une valeur par ligne ».
 */

/** État renvoyé par une action de formulaire admin. */
export type ActionState = {
  ok?: boolean;
  message?: string;
  /** Erreurs par champ, affichées en liste au-dessus du bouton. */
  errors?: string[];
  /** Adresse où aller après une création réussie. */
  redirectTo?: string;
};

export function reader(fd: FormData) {
  const str = (k: string) => String(fd.get(k) ?? "").trim();
  return {
    str,
    /** Chaîne vide → null. */
    opt: (k: string) => str(k) || null,
    bool: (k: string) => fd.get(k) === "on" || fd.get(k) === "true",
    /** Entier ou null (vide ou invalide). */
    int: (k: string) => {
      const s = str(k).replace(/\s/g, "");
      return /^-?\d+$/.test(s) ? Number(s) : null;
    },
    /** Nombre décimal (« 60,5 » ou « 60.5 ») ou null. */
    num: (k: string) => parseDecimal(str(k)),
    /** Montant en euros → centimes, ou null. */
    euros: (k: string) => parseEuros(str(k)),
    /** Une valeur par ligne (ou séparées par des virgules), sans doublon ni vide. */
    lines: (k: string, separator: RegExp = /\r?\n/) => uniqueLines(str(k), separator),
    all: (k: string) => fd.getAll(k).map((v) => String(v)),
  };
}

export function parseDecimal(raw: string): number | null {
  const s = raw.replace(/[\s  ]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

/** « 1 350,50 € », « 1350.5 » → 135050 ; null si invalide. */
export function parseEuros(raw: string): number | null {
  const s = raw.replace(/[\s  €]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/** Centimes → « 1350,50 » ou « 1350 » pour préremplir un champ. */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ",");
}

export function uniqueLines(raw: string, separator: RegExp = /\r?\n/): string[] {
  const out: string[] = [];
  for (const part of raw.split(separator)) {
    const v = part.trim();
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isSlug = (s: string) => SLUG.test(s) && s.length <= 160;

/** Erreur Postgres de clé unique (slug déjà pris). */
export const isUniqueViolation = (e: { code?: string } | null) => e?.code === "23505";
