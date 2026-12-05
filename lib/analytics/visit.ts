/**
 * Mesure d'audience interne, sans cookie (D1). Module pur (testé) : filtrage des robots et des
 * pages privées, type d'appareil, domaine référent, paramètres utm. Aucune donnée personnelle :
 * l'empreinte du visiteur est calculée côté serveur avec un sel renouvelé chaque jour.
 */

export type Visit = {
  path: string;
  artworkSlug: string | null;
  referrer_host: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  device: "mobile" | "tablet" | "desktop";
};

const BOT =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link|whatsapp|telegram|discord|preview|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|go-http|java\/|httpclient|scrapy|semrush|ahrefs|mj12|dotbot|petalbot|yandex|baidu|applebot|duckduckbot/i;

export const isBot = (ua: string) => !ua || ua.length < 20 || BOT.test(ua);

export function deviceOf(ua: string): Visit["device"] {
  if (/ipad|tablet|kindle|silk|playbook|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

/** Pages exclues : administration, espace client, commandes (numéros, jetons), routes techniques. */
const PRIVATE = /^\/(admin|bif|api|compte|commande|connexion|_next|styleguide)(\/|$)/;

const clip = (v: string | null, n = 100) => (v ? v.trim().slice(0, n) || null : null);

/**
 * Normalise une visite envoyée par le navigateur. `null` si elle ne doit pas être comptée.
 * `siteHost` : domaine du site, pour ne pas compter la navigation interne comme provenance.
 */
export function normalizeVisit(
  input: { url: unknown; referrer: unknown; ua: string },
  siteHost: string,
): Visit | null {
  if (isBot(input.ua) || typeof input.url !== "string" || input.url.length > 2000) return null;
  let url: URL;
  try {
    url = new URL(input.url, "https://site.invalid");
  } catch {
    return null;
  }
  let path: string;
  try {
    path = decodeURIComponent(url.pathname).replace(/\/+$/, "") || "/";
  } catch {
    return null;
  }
  if (path.length > 300 || PRIVATE.test(path)) return null;

  let referrerHost: string | null = null;
  if (typeof input.referrer === "string" && input.referrer) {
    try {
      const host = new URL(input.referrer).hostname.replace(/^www\./, "").toLowerCase();
      if (host && host !== siteHost.replace(/^www\./, "").toLowerCase())
        referrerHost = host.slice(0, 100);
    } catch {
      /* référent illisible : ignoré */
    }
  }
  const slug = /^\/oeuvres\/([a-z0-9-]{1,160})$/.exec(path)?.[1] ?? null;
  return {
    path,
    artworkSlug: slug,
    referrer_host: referrerHost,
    utm_source: clip(url.searchParams.get("utm_source")),
    utm_medium: clip(url.searchParams.get("utm_medium")),
    utm_campaign: clip(url.searchParams.get("utm_campaign")),
    device: deviceOf(input.ua),
  };
}
