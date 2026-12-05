"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Signale chaque page vue à /api/vue (mesure interne sans cookie, D1). Rien n'est stocké dans le
 * navigateur. La provenance n'est transmise qu'à l'arrivée sur le site.
 */
export function VisitBeacon() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    const body = JSON.stringify({
      url: window.location.pathname + window.location.search,
      referrer: first.current ? document.referrer : "",
    });
    first.current = false;
    try {
      if (!navigator.sendBeacon?.("/api/vue", new Blob([body], { type: "application/json" }))) {
        void fetch("/api/vue", {
          method: "POST",
          body,
          keepalive: true,
          headers: { "Content-Type": "application/json" },
        });
      }
    } catch {
      /* la mesure ne doit jamais gêner la navigation */
    }
  }, [pathname]);
  return null;
}
