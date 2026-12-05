/**
 * Données marketing d'une commande (20.4), lues dans les cookies propriétaires posés seulement
 * après consentement : identifiants de clic Google Ads (`ae_gclid`) et identifiant client GA4
 * (`_ga`). Module pur (testé). Sans consentement, il n'y a rien à lire : `null`.
 */
export type OrderMarketing = {
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  clicked_at?: string;
  ga_client_id?: string;
};

const ID = /^[\w-]{1,200}$/;

export function marketingFromCookies(
  get: (name: string) => string | undefined,
): OrderMarketing | null {
  const out: OrderMarketing = {};
  const raw = get("ae_gclid");
  if (raw) {
    try {
      const v = JSON.parse(decodeURIComponent(raw)) as Record<string, unknown>;
      for (const k of ["gclid", "gbraid", "wbraid"] as const) {
        const x = v[k];
        if (typeof x === "string" && ID.test(x)) out[k] = x;
      }
      if (typeof v.at === "string" && !Number.isNaN(Date.parse(v.at))) out.clicked_at = v.at;
    } catch {
      /* cookie illisible : ignoré */
    }
  }
  // « GA1.1.123456789.1700000000 » → identifiant client « 123456789.1700000000 ».
  const ga = get("_ga")?.match(/^GA\d\.\d+\.(\d+\.\d+)$/);
  if (ga) out.ga_client_id = ga[1];
  return Object.keys(out).length ? out : null;
}
