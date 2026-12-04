"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/icons";
import { usePrefersReducedMotion } from "@/lib/hooks/usePrefersReducedMotion";

/**
 * Bandeau d'annonce (spec 7.1, 6.9) : messages éditables (`settings.announcements`),
 * flèches ‹ ›, défilement automatique toutes les 5 s avec fondu horizontal.
 * La lecture automatique s'arrête au survol, au focus, quand l'onglet est caché
 * et en mouvement réduit.
 */
export function AnnouncementBar({ messages }: { messages: string[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const reducedMotion = usePrefersReducedMotion();
  const count = messages.length;

  useEffect(() => {
    if (count < 2 || paused || reducedMotion) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setDirection(1);
      setIndex((i) => (i + 1) % count);
    }, 5000);
    return () => window.clearInterval(id);
  }, [count, paused, reducedMotion]);

  if (count === 0) return null;

  const go = (step: 1 | -1) => {
    setDirection(step);
    setIndex((i) => (i + step + count) % count);
  };

  return (
    <section
      aria-label="Informations"
      aria-roledescription="carrousel"
      className="relative border-b border-border bg-bg-alt"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="mx-auto flex h-9 max-w-3xl items-center justify-between px-2">
        {count > 1 && (
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Message précédent"
            className="grid size-9 shrink-0 place-items-center text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-text"
          >
            <IconChevronLeft size={16} />
          </button>
        )}
        <div className="relative h-full flex-1 overflow-hidden">
          {messages.map((message, i) => (
            <p
              key={message}
              aria-hidden={i !== index}
              data-active={i === index}
              style={{ "--from": `${direction * 24}px` } as CSSProperties}
              className="announcement absolute inset-0 flex items-center justify-center px-2 text-center text-[11px] uppercase tracking-[0.08em] sm:text-[12px]"
            >
              {message}
            </p>
          ))}
        </div>
        {count > 1 && (
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Message suivant"
            className="grid size-9 shrink-0 place-items-center text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-text"
          >
            <IconChevronRight size={16} />
          </button>
        )}
      </div>
    </section>
  );
}
