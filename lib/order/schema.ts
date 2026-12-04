/**
 * Formulaire de commande (spec 12.4) : même schéma Zod dans le navigateur et sur le serveur.
 * Les messages d'erreur sont rédigés pour l'acheteur, affichés sous chaque champ.
 */
import { z } from "zod";
import { isCountry } from "./countries";

const required = (label: string, max = 120) =>
  z
    .string()
    .trim()
    .min(1, `Indiquez ${label}.`)
    .max(max, `${label[0]!.toUpperCase()}${label.slice(1)} : ${max} caractères au maximum.`);

const optional = (max = 120) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères au maximum.`)
    .optional()
    .transform((v) => (v ? v : undefined));

/** Téléphone français (06 12 34 56 78, +33 6…) ou international (+44 …) : 8 à 15 chiffres. */
export function normalizePhone(raw: string): string | null {
  const s = raw.trim();
  if (!/^\+?[\d\s.\-()]+$/.test(s)) return null;
  const digits = s.replace(/\D/g, "");
  if (s.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.startsWith("00"))
    return digits.length >= 10 && digits.length <= 17 ? `+${digits.slice(2)}` : null;
  // Numéro français sans indicatif : 10 chiffres commençant par 0.
  if (/^0[1-9]\d{8}$/.test(digits)) return `+33${digits.slice(1)}`;
  return null;
}

export const addressSchema = z.object({
  line1: required("l'adresse", 200),
  line2: optional(200),
  postal_code: required("le code postal", 20),
  city: required("la ville", 100),
  country: z.string().trim().toUpperCase().refine(isCountry, "Choisissez un pays dans la liste."),
});

const billingSchema = addressSchema.extend({
  first_name: required("le prénom", 80),
  last_name: required("le nom", 80),
});

export const cartLineSchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(160),
  variantId: z.uuid().nullable(),
  qty: z.number().int().min(1).max(10),
});

export const checkoutSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, "Indiquez votre adresse e-mail.")
      .pipe(z.email("Cette adresse e-mail ne semble pas valide.").max(254)),
    phone: z
      .string()
      .trim()
      .min(1, "Indiquez un numéro de téléphone (utile au transporteur).")
      .refine((v) => normalizePhone(v) !== null, "Ce numéro de téléphone ne semble pas valide.")
      .transform((v) => normalizePhone(v)!),
    first_name: required("votre prénom", 80),
    last_name: required("votre nom", 80),
    shipping: addressSchema,
    billing_same: z.boolean(),
    billing: billingSchema.optional(),
    company_name: optional(120),
    company_vat: optional(30),
    gift_card: optional(40),
    note: optional(1000),
    payment: z.literal("virement", { error: "Choisissez un moyen de paiement disponible." }),
    accept_terms: z.literal(true, {
      error: "Cochez la case pour accepter les conditions générales de vente.",
    }),
    newsletter: z.boolean(),
    cart: z.array(cartLineSchema).min(1, "Votre panier est vide.").max(30),
  })
  .superRefine((v, ctx) => {
    if (!v.billing_same && !v.billing) {
      ctx.addIssue({
        code: "custom",
        path: ["billing", "line1"],
        message: "Indiquez l'adresse de facturation.",
      });
    }
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;

/** Erreurs par champ, clé = chemin pointé (« shipping.city »). La première erreur d'un champ gagne. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Suggestion de correction des fautes courantes de domaine (« gmial.com » → « gmail.com »)
// ---------------------------------------------------------------------------

const DOMAINS = [
  "gmail.com",
  "hotmail.fr",
  "hotmail.com",
  "yahoo.fr",
  "yahoo.com",
  "orange.fr",
  "wanadoo.fr",
  "free.fr",
  "sfr.fr",
  "laposte.net",
  "outlook.fr",
  "outlook.com",
  "live.fr",
  "icloud.com",
  "me.com",
  "bbox.fr",
  "neuf.fr",
  "aol.com",
  "protonmail.com",
  "proton.me",
];

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      // Inversion de deux lettres voisines (« gmial ») : une seule faute.
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
      }
    }
  }
  return d[a.length]![b.length]!;
}

/** Adresse corrigée si le domaine ressemble de très près à un domaine courant, sinon `null`. */
export function suggestEmail(email: string): string | null {
  const m = /^([^@\s]+)@([^@\s]+)$/.exec(email.trim().toLowerCase());
  if (!m) return null;
  const [, local, domain] = m as unknown as [string, string, string];
  if (DOMAINS.includes(domain)) return null;
  // Domaines courts (« mac.com ») : une seule faute tolérée, pour ne pas corriger un vrai domaine.
  const max = domain.length >= 9 ? 2 : 1;
  let best: { d: string; n: number } | null = null;
  for (const d of DOMAINS) {
    const n = distance(domain, d);
    if (n <= max && (!best || n < best.n)) best = { d, n };
  }
  return best ? `${local}@${best.d}` : null;
}
