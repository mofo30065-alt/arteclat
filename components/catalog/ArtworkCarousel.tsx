"use client";

import { useEffect, useRef, useState } from "react";
import { ProductCard, type ProductCardData } from "@/components/catalog/ProductCard";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/icons";

/**
 * Carrousel d'œuvres (spec 5.3, 6.13) : défilement horizontal aimanté, 5 à 6 cartes visibles sur
 * ordinateur, 1,6 sur mobile (on devine la suivante). Flèches rondes au survol de la section,
 * fine barre de progression sous le carrousel en mobile.
 */
export function ArtworkCarousel({ cards, label }: { cards: ProductCardData[]; label: string }) {
  const track = useRef<HTMLUListElement>(null);
  const [state, setState] = useState({ progress: 0, start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      setState({
        progress: max > 0 ? el.scrollLeft / max : 1,
        start: el.scrollLeft <= 2,
        end: el.scrollLeft >= max - 2,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  };

  const arrow =
    "carousel-arrow absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-bg-alt shadow-[0_4px_14px_rgb(0_0_0/0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:invisible md:grid";

  return (
    <div className="carousel group/carousel relative" role="region" aria-label={label}>
      <ul ref={track} className="carousel-track">
        {cards.map((card) => (
          <li key={card.slug} className="carousel-item">
            <ProductCard
              data={card}
              sizes="(min-width: 1280px) 18vw, (min-width: 768px) 30vw, 60vw"
            />
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={`${arrow} -left-2`}
        onClick={() => scroll(-1)}
        disabled={state.start}
        aria-label="Œuvres précédentes"
      >
        <IconChevronLeft />
      </button>
      <button
        type="button"
        className={`${arrow} -right-2`}
        onClick={() => scroll(1)}
        disabled={state.end}
        aria-label="Œuvres suivantes"
      >
        <IconChevronRight />
      </button>
      <div
        aria-hidden="true"
        className="mx-auto mt-6 h-0.5 w-32 overflow-hidden bg-border md:hidden"
      >
        <div
          className="h-full bg-text"
          style={{ width: `${Math.max(15, state.progress * 100)}%` }}
        />
      </div>
    </div>
  );
}
