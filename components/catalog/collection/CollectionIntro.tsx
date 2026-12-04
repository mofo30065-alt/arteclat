"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Texte d'introduction d'une collection (9.2, 4) : replié au-delà de 4 lignes avec un dégradé,
 * lien souligné « En lire plus » / « Réduire ». Sans JavaScript, le texte reste entier.
 * Le HTML vient de `categories.intro_html`, saisi dans l'admin.
 */
export function CollectionIntro({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const [overflows, setOverflows] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 24;
      setOverflows(el.scrollHeight > lineHeight * 4 + 2);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const collapsed = overflows && !open;

  return (
    <div className="mx-auto mt-6 max-w-5xl text-center text-[14px] leading-6 text-text">
      <div className="relative">
        <div
          ref={ref}
          id={id}
          className={`collection-intro overflow-hidden ${collapsed ? "max-h-24" : ""}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
        {collapsed && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-b from-transparent to-bg"
          />
        )}
      </div>
      {overflows && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="mt-4 text-[14px] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          {open ? "Réduire" : "En lire plus"}
        </button>
      )}
    </div>
  );
}
