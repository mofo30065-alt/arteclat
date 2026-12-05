import type { PublicSettings } from "@/lib/site/types";
import type { TagIds } from "./gtag";

/**
 * Identifiants Google : ceux de l'admin (Paramètres), sinon ceux des variables d'environnement.
 * Format vérifié : une valeur mal saisie ne charge rien.
 */
export function tagIds(s: Pick<PublicSettings, "tracking">): TagIds {
  const ga4 = s.tracking?.ga4_measurement_id || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || null;
  const ads = s.tracking?.google_ads_id || process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || null;
  return {
    ga4: ga4 && /^G-[A-Z0-9]{4,20}$/.test(ga4) ? ga4 : null,
    ads: ads && /^AW-\d{5,15}$/.test(ads) ? ads : null,
  };
}
