/** Contenus éditables de la structure du site (tables `menus` et `settings`). */

export type MenuLink = { label: string; href: string; enabled?: boolean };

export type MenuVisual = {
  title: string;
  subtitle?: string | null;
  href: string;
  image?: string | null;
  enabled?: boolean;
};

export type HeaderMenu = {
  label: string;
  href: string;
  text?: string | null;
  columns: { title: string | null; links: MenuLink[] }[];
  visuals: MenuVisual[];
};

export type FooterColumn = { label: string; links: MenuLink[] };

/** Réglages publics (fonction `public_settings`, sans la partie privée). */
export type PublicSettings = {
  announcements: string[];
  shop: {
    reservation_days: number;
    shipping_cents: number;
    shipping_delay_label: string;
    withdrawal_days: number;
    transparent_header: boolean;
    /** Option « Carte bancaire ou prépayée — bientôt disponible » au checkout (D34). */
    show_card_unavailable?: boolean;
    /** Mention TVA des documents (régime validé par l'expert-comptable, 14.4). */
    vat_mention?: string | null;
    vat_regime?: string | null;
    /** Version des CGV acceptées à la commande. */
    terms_version: string;
    /** Frais de retour en cas de rétractation (14.3) : selon les CGV. */
    return_costs_paid_by?: "client" | "vendeur" | null;
  };
  /** Coordonnées de virement, affichées après la commande (12.6). */
  bank: {
    account_holder: string;
    iban: string;
    bic: string;
    bank_name: string;
    is_demo?: boolean;
  };
  contact: {
    whatsapp_number: string | null;
    whatsapp_default_message: string | null;
  };
  company: {
    legal_name: string;
    email: string;
    phone: string;
    response_hours: string;
    address?: string;
    siret?: string;
    rcs?: string;
    vat_number?: string;
    legal_form?: string;
    capital?: string;
  };
  social: { instagram: string | null; facebook: string | null };
  tracking: { ga4_measurement_id: string | null; google_ads_id: string | null };
};
