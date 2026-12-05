/**
 * Repères {{…}} des pages de contenu, des pages légales et de la FAQ (phase 10). Ils sont remplacés
 * à l'affichage par les paramètres (`settings`) : la raison sociale, le SIRET ou un délai changés
 * dans l'admin se mettent à jour partout, sans retoucher les textes. Module pur (testé).
 */
import { formatPrice } from "@/lib/money";
import type { PublicSettings } from "@/lib/site/types";
import { frenchSpacing } from "@/lib/text";

/** Paramètres lus par les pages (la fonction `public_settings` renvoie tout sauf `private`). */
export type ContentSettings = PublicSettings & {
  company: PublicSettings["company"] & {
    host?: string;
    publication_director?: string;
  };
  legal?: { mediator_name?: string; mediator_url?: string };
};

const TODO = (what: string) => `[À COMPLÉTER : ${what}]`;
const provided = (value: string | null | undefined) =>
  value && !value.startsWith("[À COMPLÉTER") ? value : "";

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** SIRET exploitable (14 chiffres, espaces tolérées), sinon `null` (valeur encore à compléter). */
export function siretDigits(siret: string | null | undefined): string | null {
  const d = (siret ?? "").replace(/\s/g, "");
  return /^\d{14}$/.test(d) ? d : null;
}

/** Fiche officielle de l'entreprise (13.1), ou l'annuaire lui-même tant que le SIRET manque. */
export function annuaireUrl(siret: string | null | undefined): string {
  const d = siretDigits(siret);
  return d
    ? `https://annuaire-entreprises.data.gouv.fr/etablissement/${d}`
    : "https://annuaire-entreprises.data.gouv.fr/";
}

/**
 * Valeurs des repères. Texte brut, échappé au remplacement ; seul `lien_annuaire` est du HTML,
 * construit ici.
 */
export function contentTokens(s: ContentSettings, siteUrl: string): Record<string, string> {
  const c = s.company;
  const returnCosts =
    s.shop.return_costs_paid_by === "client"
      ? "Les frais de retour de l'œuvre sont à la charge du Client."
      : s.shop.return_costs_paid_by === "vendeur"
        ? "Les frais de retour de l'œuvre sont pris en charge par Art Éclat."
        : TODO("frais de retour à la charge du client ou d'Art Éclat");
  return {
    raison_sociale: provided(c.legal_name),
    forme_juridique: provided(c.legal_form),
    capital: provided(c.capital),
    adresse: provided(c.address),
    siret: provided(c.siret),
    rcs: provided(c.rcs),
    tva_intra: provided(c.vat_number),
    telephone: provided(c.phone),
    email: provided(c.email),
    horaires: provided(c.response_hours),
    directeur_publication: provided(c.publication_director),
    hebergeur: provided(c.host),
    mediateur: s.legal?.mediator_name || TODO("médiateur de la consommation"),
    mediateur_site: s.legal?.mediator_url || TODO("site du médiateur"),
    reservation_jours: String(s.shop.reservation_days),
    retractation_jours: String(s.shop.withdrawal_days),
    livraison_forfait: formatPrice(s.shop.shipping_cents),
    delai_expedition: s.shop.shipping_delay_label,
    mention_tva: s.shop.vat_mention || TODO("mention TVA validée par l'expert-comptable"),
    frais_retour: returnCosts,
    site: siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""),
  };
}

const HTML_TOKENS = new Set(["lien_annuaire"]);

function htmlToken(name: string, s: ContentSettings): string | null {
  if (name === "lien_annuaire") {
    return `<a href="${annuaireUrl(s.company.siret)}" target="_blank" rel="noopener noreferrer">Vérifier notre entreprise sur l'annuaire officiel des entreprises</a>`;
  }
  return null;
}

/** Espaces insécables dans les seuls nœuds de texte d'un HTML (entités et balises intactes). */
export function frenchSpacingHtml(html: string): string {
  return html.replace(/(^|>)([^<]+)/g, (_m, open: string, text: string) => {
    const parts = text.split(/(&[#a-zA-Z0-9]+;)/);
    const spaced = parts.map((p, i) => (i % 2 ? p : frenchSpacing(p))).join("");
    // Ponctuation juste après une balise fermante (« </strong> : ») : espace rendue insécable.
    return open + spaced.replace(/^ +([:»])/u, " $1").replace(/^ +([;!?])/u, " $1");
  });
}

/**
 * Remplace les repères connus ; un repère inconnu reste visible tel quel, pour que l'admin le
 * remarque. Les valeurs sont échappées (le HTML de la page vient de l'admin, déjà nettoyé).
 */
export function fillTokens(html: string, s: ContentSettings, siteUrl: string): string {
  const values = contentTokens(s, siteUrl);
  const filled = html.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, name: string) => {
    if (HTML_TOKENS.has(name)) return htmlToken(name, s) ?? m;
    const v = values[name];
    return v === undefined ? m : escapeHtml(v);
  });
  return frenchSpacingHtml(filled);
}

/** Liste affichée dans l'admin, sous l'éditeur. */
export const TOKEN_NAMES = [
  "raison_sociale",
  "forme_juridique",
  "capital",
  "adresse",
  "siret",
  "rcs",
  "tva_intra",
  "telephone",
  "email",
  "horaires",
  "directeur_publication",
  "hebergeur",
  "mediateur",
  "mediateur_site",
  "reservation_jours",
  "retractation_jours",
  "livraison_forfait",
  "delai_expedition",
  "mention_tva",
  "frais_retour",
  "site",
  "lien_annuaire",
] as const;

/** Texte brut d'un HTML (JSON-LD FAQPage, descriptions). */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|li|h[2-4])>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
