"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics/gtag";

/**
 * Envoie un événement GA4 à l'affichage (20.4) : `view_item`, `view_item_list`,
 * `begin_checkout`, `place_order`. Sans consentement, rien ne part. `onceKey` : envoyé une
 * seule fois par session de navigation (page de confirmation rouverte, par exemple).
 */
export function AnalyticsEvent({
  name,
  params,
  onceKey,
}: {
  name: string;
  params?: Record<string, unknown>;
  onceKey?: string;
}) {
  const payload = JSON.stringify(params ?? {});
  useEffect(() => {
    // Laisse aux balises le temps d'être chargées si le consentement est déjà donné.
    const timer = window.setTimeout(() => {
      if (onceKey) {
        try {
          const key = `ae:evt:${onceKey}`;
          if (window.sessionStorage.getItem(key)) return;
          window.sessionStorage.setItem(key, "1");
        } catch {
          /* stockage indisponible : l'événement part quand même */
        }
      }
      track(name, JSON.parse(payload) as Record<string, unknown>);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [name, payload, onceKey]);
  return null;
}
