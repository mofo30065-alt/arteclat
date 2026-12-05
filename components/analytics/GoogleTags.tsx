"use client";

import { useEffect } from "react";
import { applyConsent, captureClickIds, storeClickIds, type TagIds } from "@/lib/analytics/gtag";
import { CONSENT_EVENT, readConsent, type Consent } from "@/lib/consent";

/**
 * Branche GA4 et Google Ads sur le bandeau cookies (Consent Mode v2, 14.5, 20.4) : rien n'est
 * chargé tant que le visiteur n'a pas accepté ; chaque changement de choix est appliqué aussitôt.
 */
export function GoogleTags({ ids }: { ids: TagIds }) {
  useEffect(() => {
    if (!ids.ga4 && !ids.ads) return;
    captureClickIds(window.location.search);
    const apply = (c: Consent | null) => {
      applyConsent(c, ids);
      storeClickIds(c);
    };
    apply(readConsent());
    const onChange = (e: Event) => apply((e as CustomEvent<Consent>).detail);
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, [ids]);
  return null;
}
