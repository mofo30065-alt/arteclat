/**
 * Google Analytics 4 et Google Ads avec Google Consent Mode v2 (14.5, 20.4), côté navigateur.
 *
 * Rien n'est chargé ni déposé avant un consentement : le script gtag.js n'est ajouté à la page
 * qu'au premier « accepter » (mesure ou publicité). Il démarre avec tous les signaux refusés,
 * puis reçoit le choix réel. Un retrait du consentement repasse les signaux à « refusé » et
 * efface les cookies Google et `ae_gclid`.
 */
import type { Consent } from "@/lib/consent";

export type TagIds = { ga4: string | null; ads: string | null };

type Gtag = (...args: unknown[]) => void;
type TagWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag; __aeTagsLoaded?: boolean };

export const GTAG_SRC = "https://www.googletagmanager.com/gtag/js";
export const CLICK_ID_COOKIE = "ae_gclid";
const CLICK_ID_DAYS = 90;
const CLICK_PARAMS = ["gclid", "gbraid", "wbraid"] as const;

const w = () => window as TagWindow;

export const tagsLoaded = () => typeof window !== "undefined" && !!w().__aeTagsLoaded;

function consentState(c: Pick<Consent, "analytics" | "ads">) {
  const ads = c.ads ? "granted" : "denied";
  return {
    analytics_storage: c.analytics ? "granted" : "denied",
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
  };
}

function load(ids: TagIds, c: Pick<Consent, "analytics" | "ads">) {
  const win = w();
  win.dataLayer = win.dataLayer ?? [];
  // Fonction officielle de Google : pousse l'objet `arguments` tel quel.
  win.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    win.dataLayer!.push(arguments);
  };
  win.gtag("consent", "default", {
    ...consentState({ analytics: false, ads: false }),
    wait_for_update: 500,
  });
  win.gtag("set", "ads_data_redaction", true);
  win.gtag("consent", "update", consentState(c));
  win.gtag("js", new Date());
  const primary = (c.analytics && ids.ga4) || (c.ads && ids.ads) || ids.ga4 || ids.ads;
  if (ids.ga4 && c.analytics) win.gtag("config", ids.ga4, { anonymize_ip: true });
  if (ids.ads && c.ads) win.gtag("config", ids.ads);

  const script = document.createElement("script");
  script.async = true;
  script.src = `${GTAG_SRC}?id=${encodeURIComponent(primary!)}`;
  script.dataset.aeTags = "";
  document.head.appendChild(script);
  win.__aeTagsLoaded = true;
}

const isAnalyticsCookie = (n: string) => n === "_ga" || n.startsWith("_ga_");
const isAdsCookie = (n: string) => n === "_gcl_au" || n === CLICK_ID_COOKIE;

/** Efface les cookies des catégories refusées (sur le domaine courant et son parent). */
export function clearTrackingCookies(refused: { analytics: boolean; ads: boolean }) {
  const names = document.cookie
    .split(";")
    .map((c) => c.split("=")[0]!.trim())
    .filter((n) => (refused.analytics && isAnalyticsCookie(n)) || (refused.ads && isAdsCookie(n)));
  const host = window.location.hostname;
  const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
  for (const name of names) {
    for (const d of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
    }
  }
}

/** Applique un choix de consentement. Sans identifiant configuré, ne fait rien. */
export function applyConsent(consent: Pick<Consent, "analytics" | "ads"> | null, ids: TagIds) {
  if (!ids.ga4 && !ids.ads) return;
  const c = {
    analytics: !!consent?.analytics && !!ids.ga4,
    ads: !!consent?.ads && !!ids.ads,
  };
  if (!tagsLoaded()) {
    if (c.analytics || c.ads) load(ids, c);
    // Cookies d'un ancien choix (identifiant de clic…) : effacés pour les catégories refusées.
    clearTrackingCookies({ analytics: !c.analytics, ads: !c.ads });
    return;
  }
  const win = w();
  win.gtag!("consent", "update", consentState(c));
  if (c.analytics && ids.ga4) win.gtag!("config", ids.ga4, { anonymize_ip: true });
  if (c.ads && ids.ads) win.gtag!("config", ids.ads);
  clearTrackingCookies({ analytics: !c.analytics, ads: !c.ads });
}

/** Événement GA4 (20.4). Ignoré tant que les balises ne sont pas chargées (pas de consentement). */
export function track(event: string, params: Record<string, unknown> = {}) {
  if (!tagsLoaded()) return;
  w().gtag?.("event", event, params);
}

// ---------------------------------------------------------------------------
// Identifiants de clic Google Ads (gclid, gbraid, wbraid), 20.4
// ---------------------------------------------------------------------------

let pendingClickIds: Record<string, string> | null = null;

/** Lit les identifiants de clic de l'adresse d'arrivée et les garde en mémoire, sans rien écrire. */
export function captureClickIds(search: string) {
  const params = new URLSearchParams(search);
  const found: Record<string, string> = {};
  for (const p of CLICK_PARAMS) {
    const v = params.get(p);
    if (v && /^[\w-]{1,200}$/.test(v)) found[p] = v;
  }
  if (Object.keys(found).length) pendingClickIds = found;
}

/**
 * Enregistre les identifiants de clic dans un cookie propriétaire de 90 jours, seulement avec
 * le consentement « publicité ». Le serveur les reprend dans `orders.marketing` à la commande.
 */
export function storeClickIds(consent: Pick<Consent, "ads"> | null) {
  if (!consent?.ads || !pendingClickIds) return;
  const value = encodeURIComponent(
    JSON.stringify({ ...pendingClickIds, at: new Date().toISOString() }),
  );
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CLICK_ID_COOKIE}=${value}; Max-Age=${CLICK_ID_DAYS * 86400}; path=/; SameSite=Lax${secure}`;
  pendingClickIds = null;
}
