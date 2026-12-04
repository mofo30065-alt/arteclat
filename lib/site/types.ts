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
  };
  social: { instagram: string | null; facebook: string | null };
  tracking: { ga4_measurement_id: string | null; google_ads_id: string | null };
};
