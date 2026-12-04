"use client";

import { useEffect, useRef } from "react";

// ---------------------------------------------------------------------------
// Cloudflare Turnstile (spec 12.4), seulement si une clé de site est configurée.
// ---------------------------------------------------------------------------

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

/** Widget invisible (n'apparaît que si Cloudflare demande une interaction). Remonter = réinitialiser. */
export function Turnstile({
  siteKey,
  onToken,
}: {
  siteKey: string;
  onToken: (t: string | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(onToken);
  useEffect(() => {
    callback.current = onToken;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = window as unknown as { turnstile?: TurnstileApi };
    let id: string | null = null;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !w.turnstile) return;
      id = w.turnstile.render(el, {
        sitekey: siteKey,
        language: "fr",
        appearance: "interaction-only",
        callback: (t: string) => callback.current(t),
        "expired-callback": () => callback.current(null),
      });
    };
    if (w.turnstile) mount();
    else {
      let script = document.querySelector<HTMLScriptElement>("script[data-turnstile]");
      if (!script) {
        script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.dataset.turnstile = "";
        document.head.appendChild(script);
      }
      script.addEventListener("load", mount, { once: true });
    }
    return () => {
      cancelled = true;
      if (id) w.turnstile?.remove(id);
    };
  }, [siteKey]);

  return <div ref={ref} />;
}
