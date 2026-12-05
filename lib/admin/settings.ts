/**
 * Paramètres de la boutique (spec 16.7) : lecture du formulaire → correctif pour
 * `update_settings`. Module pur (testé). Les coordonnées bancaires ont leur propre parcours.
 */
import { reader } from "./form";

export type SettingsPatch = Record<string, unknown>;

/** Champs de l'identité de la société : obligatoires (utilisés dans les PDF et e-mails). */
export const COMPANY_FIELDS = [
  ["legal_name", "Raison sociale"],
  ["legal_form", "Forme juridique"],
  ["capital", "Capital social"],
  ["siret", "SIRET"],
  ["rcs", "RCS"],
  ["vat_number", "N° TVA intracommunautaire"],
  ["address", "Adresse du siège"],
  ["phone", "Téléphone"],
  ["email", "E-mail de contact"],
  ["response_hours", "Délai de réponse affiché"],
  ["publication_director", "Directeur de la publication"],
  ["host", "Hébergeur (nom, adresse, téléphone)"],
] as const;

const httpsUrl = (s: string) => /^https:\/\/[^\s]+$/.test(s);

/** Lit le formulaire des paramètres. Renvoie le correctif ou la liste des erreurs. */
export function settingsPatchFromForm(
  fd: FormData,
): { patch: SettingsPatch; errors: [] } | { patch: null; errors: string[] } {
  const f = reader(fd);
  const errors: string[] = [];

  const company: Record<string, string> = {};
  for (const [key, label] of COMPANY_FIELDS) {
    const v = f.str(`company_${key}`);
    if (!v)
      errors.push(
        `${label} : champ obligatoire (gardez le texte « [À COMPLÉTER : …] » s'il n'est pas encore connu).`,
      );
    company[key] = v;
  }
  if (
    company.email &&
    !company.email.startsWith("[") &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(company.email)
  ) {
    errors.push("E-mail de contact : adresse invalide.");
  }

  const intIn = (key: string, label: string, min: number, max: number) => {
    const v = f.int(key);
    if (v === null || v < min || v > max) {
      errors.push(`${label} : nombre entier entre ${min} et ${max}.`);
      return min;
    }
    return v;
  };
  const shippingCents = f.euros("shop_shipping_euros");
  if (shippingCents === null || shippingCents > 100_000)
    errors.push("Forfait de livraison : montant en euros invalide.");
  const returnCosts = f.str("shop_return_costs_paid_by");
  const shop = {
    reservation_days: intIn("shop_reservation_days", "Durée de réservation", 1, 30),
    reminder_after_hours: intIn("shop_reminder_after_hours", "Relance après", 12, 240),
    partial_payment_extension_days: intIn(
      "shop_partial_payment_extension_days",
      "Prolongation après paiement partiel",
      0,
      14,
    ),
    withdrawal_days: intIn("shop_withdrawal_days", "Délai de rétractation", 14, 60),
    shipping_cents: shippingCents ?? 0,
    shipping_delay_label: f.str("shop_shipping_delay_label") || "3 à 5 jours ouvrés",
    vat_regime: f.opt("shop_vat_regime"),
    vat_mention: f.opt("shop_vat_mention"),
    terms_version: f.str("shop_terms_version"),
    return_costs_paid_by:
      returnCosts === "client" || returnCosts === "vendeur" ? returnCosts : null,
    show_card_unavailable: f.bool("shop_show_card_unavailable"),
    transparent_header: f.bool("shop_transparent_header"),
  };
  if (!shop.terms_version) errors.push("Version des CGV : champ obligatoire.");

  const mediatorUrl = f.str("legal_mediator_url");
  const legal = { mediator_name: f.str("legal_mediator_name"), mediator_url: mediatorUrl };
  if (!legal.mediator_name) errors.push("Médiateur de la consommation : champ obligatoire.");
  if (mediatorUrl && !mediatorUrl.startsWith("[") && !httpsUrl(mediatorUrl)) {
    errors.push("Site du médiateur : adresse en https://… attendue.");
  }

  const whatsapp = f.str("contact_whatsapp_number").replace(/[\s.\-()]/g, "");
  if (whatsapp && !/^\+?\d{8,15}$/.test(whatsapp)) {
    errors.push("Numéro WhatsApp : format international attendu, par exemple +33 6 12 34 56 78.");
  }
  const contact = {
    whatsapp_number: whatsapp ? (whatsapp.startsWith("+") ? whatsapp : `+${whatsapp}`) : null,
    whatsapp_default_message: f.opt("contact_whatsapp_default_message"),
  };

  const social = { instagram: f.opt("social_instagram"), facebook: f.opt("social_facebook") };
  for (const [k, v] of Object.entries(social)) {
    if (v && !httpsUrl(v))
      errors.push(
        `${k === "instagram" ? "Instagram" : "Facebook"} : adresse en https://… attendue.`,
      );
  }

  const ga4 = f.opt("tracking_ga4_measurement_id");
  const ads = f.opt("tracking_google_ads_id");
  if (ga4 && !/^G-[A-Z0-9]{4,20}$/.test(ga4)) errors.push("Identifiant GA4 : format G-XXXXXXX.");
  if (ads && !/^AW-\d{5,15}$/.test(ads))
    errors.push("Identifiant Google Ads : format AW-123456789.");
  const tracking = { ga4_measurement_id: ga4, google_ads_id: ads };

  const announcements = f.lines("announcements").slice(0, 6);
  if (announcements.some((a) => a.length > 140))
    errors.push("Annonces : 140 caractères au plus par message.");

  if (errors.length) return { patch: null, errors };
  return { patch: { company, shop, legal, contact, social, tracking, announcements }, errors: [] };
}

/** Messages lisibles des erreurs de `update_bank_details`. */
export function bankErrorMessage(message: string): string {
  if (message.includes("iban_confirmation_mismatch"))
    return "Les deux IBAN saisis ne sont pas identiques.";
  if (message.includes("invalid_iban"))
    return "IBAN invalide : vérifiez sa clé de contrôle (27 caractères pour un IBAN français).";
  if (message.includes("invalid_bic"))
    return "BIC invalide : 8 ou 11 caractères, par exemple AGRIFRPPXXX.";
  if (message.includes("missing_account_holder")) return "Le titulaire du compte est obligatoire.";
  return "La modification a échoué. Réessayez.";
}
