/**
 * Consentement aux traceurs (spec 14.5) : choix enregistré dans le navigateur pendant 6 mois
 * (recommandation de la CNIL), puis redemandé. Aucun traceur de mesure ou de publicité
 * ne doit se charger avant un choix « accepté » (lecture via `readConsent`).
 */

export type Consent = { analytics: boolean; ads: boolean; at: string; v: 1 };

const KEY = "ae-consent";
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 182;
export const CONSENT_EVENT = "ae:consent-change";
export const OPEN_PREFERENCES_EVENT = "ae:open-cookie-preferences";

export function readConsent(now = Date.now()): Consent | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Partial<Consent>;
    if (c.v !== 1 || typeof c.at !== "string") return null;
    if (now - Date.parse(c.at) > MAX_AGE_MS) return null;
    return { analytics: !!c.analytics, ads: !!c.ads, at: c.at, v: 1 };
  } catch {
    // Stockage indisponible (navigation privée stricte) : on considère qu'aucun choix n'est fait.
    return null;
  }
}

export function saveConsent(choice: { analytics: boolean; ads: boolean }): Consent {
  const consent: Consent = { ...choice, at: new Date().toISOString(), v: 1 };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(consent));
  } catch {
    // Le choix vaut au moins pour la page en cours.
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: consent }));
  return consent;
}

export function openCookiePreferences() {
  window.dispatchEvent(new Event(OPEN_PREFERENCES_EVENT));
}
