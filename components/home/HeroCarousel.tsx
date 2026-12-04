"use client";

import { getImageProps } from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { IconChevronDown } from "@/components/ui/icons";
import { usePrefersReducedMotion } from "@/lib/hooks/usePrefersReducedMotion";
import type { Slide } from "@/lib/home/sections";

// 2,5 s à la demande du propriétaire (D52 ; la spec 6.3 prévoyait 4 s).
const DELAY = 2500;

/**
 * Carrousel d'accueil (spec 8.3, 6.3) : diapositives plein écran, lecture automatique toutes
 * les 2,5 s (D52), en pause au survol, au focus clavier, onglet caché ou sur demande (bouton pause,
 * WCAG 2.2.2). Glissement au doigt, transition en fondu-zoom (1,06 → 1 en 1 s), points en bas
 * à droite, bouton « ↓ » vers la section suivante. Mouvement réduit : ni lecture automatique
 * ni zoom, simple fondu.
 */
export function HeroCarousel({
  slides,
}: {
  slides: (Slide & { src: string; srcMobile: string | null })[];
}) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [hidden, setHidden] = useState(false);
  const reduce = usePrefersReducedMotion();
  const root = useRef<HTMLElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const count = slides.length;
  const playing = count > 1 && !reduce && !stopped && !hovered && !focused && !hidden;

  useEffect(() => {
    const onVisibility = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % count), DELAY);
    return () => window.clearTimeout(t);
  }, [playing, index, count]);

  const go = (i: number) => setIndex(((i % count) + count) % count);

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - start.y))
      go(index + (dx < 0 ? 1 : -1));
  };

  if (count === 0) return null;

  const scrollNext = () => {
    const next = root.current?.nextElementSibling;
    if (next instanceof HTMLElement) {
      next.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }
  };

  return (
    <section
      ref={root}
      aria-roledescription="carrousel"
      aria-label="À la une"
      className="hero relative h-[78svh] min-h-[460px] overflow-hidden bg-bg-dark text-white md:h-[85svh] md:max-h-[980px]"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (swipe.current = null)}
    >
      <div aria-live={playing ? "off" : "polite"}>
        {slides.map((s, i) => (
          <HeroSlide
            key={s.href + i}
            slide={s}
            active={i === index}
            first={i === 0}
            position={`${i + 1} sur ${count}`}
          />
        ))}
      </div>

      {count > 1 && (
        <div className="absolute bottom-[4.75rem] left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 md:bottom-6 md:left-auto md:right-8 md:translate-x-0 xl:right-12">
          <button
            type="button"
            onClick={() => setStopped((v) => !v)}
            aria-label={
              stopped
                ? "Reprendre le défilement automatique"
                : "Mettre en pause le défilement automatique"
            }
            className={`mr-1 grid size-9 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${reduce ? "hidden" : ""}`}
          >
            {stopped ? <PlayIcon /> : <PauseIcon />}
          </button>
          {slides.map((s, i) => (
            <button
              key={s.href + i}
              type="button"
              onClick={() => go(i)}
              aria-label={`Diapositive ${i + 1} sur ${count} : ${s.title}`}
              aria-current={i === index ? "true" : undefined}
              className="grid size-7 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white"
            >
              <span
                className={`block size-2 rounded-full transition-[background-color,scale] duration-300 motion-reduce:transition-none ${
                  i === index ? "scale-125 bg-white" : "bg-white/50"
                }`}
              />
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={scrollNext}
        aria-label="Aller à la section suivante"
        className="absolute bottom-5 left-1/2 z-10 grid size-12 -translate-x-1/2 place-items-center rounded-full bg-bg-alt text-text shadow-[0_4px_14px_rgb(0_0_0/0.18)] transition-transform duration-300 hover:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
      >
        <IconChevronDown size={20} />
      </button>
    </section>
  );
}

function HeroSlide({
  slide,
  active,
  first,
  position,
}: {
  slide: Slide & { src: string; srcMobile: string | null };
  active: boolean;
  first: boolean;
  position: string;
}) {
  const common = {
    alt: "",
    fill: true,
    sizes: "100vw",
    quality: 80,
    // La 1re diapositive est l'image principale de la page (LCP).
    loading: first ? ("eager" as const) : ("lazy" as const),
    fetchPriority: first ? ("high" as const) : undefined,
  };
  const desktop = getImageProps({ ...common, src: slide.src });
  const mobile = slide.srcMobile ? getImageProps({ ...common, src: slide.srcMobile }) : null;

  return (
    <div
      className="hero-slide absolute inset-0"
      data-active={active}
      role="group"
      aria-roledescription="diapositive"
      aria-label={position}
      aria-hidden={!active}
      inert={!active}
    >
      <picture className="hero-media absolute inset-0 block">
        {mobile && <source media="(max-width: 767px)" srcSet={mobile.props.srcSet} sizes="100vw" />}
        {/* Visuel décoratif (<picture> + getImageProps) : le titre est dans le texte. */}
        <img {...desktop.props} alt="" className="object-cover" />
      </picture>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(to_top,rgb(0_0_0/0.45),rgb(0_0_0/0.12)_55%,rgb(0_0_0/0.05))]"
      />
      <div className="hero-copy absolute inset-x-4 bottom-[22%] flex flex-col items-center gap-6 text-center md:bottom-[20%]">
        <h2 className="border border-white px-5 py-2.5 font-heading text-[22px] uppercase leading-tight tracking-[0.06em] [text-shadow:0_1px_12px_rgb(0_0_0/0.35)] md:px-8 md:py-3 md:text-[34px]">
          {slide.title}
        </h2>
        <Link
          href={slide.href}
          className="relative inline-flex h-12 items-center overflow-hidden rounded-[6px] bg-bg-alt px-8 text-[13px] font-semibold uppercase tracking-[0.1em] text-text before:absolute before:inset-0 before:-translate-x-full before:bg-black/6 before:transition-transform before:duration-300 hover:before:translate-x-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:before:transition-none"
        >
          <span className="relative">
            {slide.ctaLabel}
            <span className="sr-only"> : {slide.title}</span>
          </span>
        </Link>
      </div>
    </div>
  );
}

const PauseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
    <rect x="3" y="2" width="2.5" height="10" rx="0.5" />
    <rect x="8.5" y="2" width="2.5" height="10" rx="0.5" />
  </svg>
);

const PlayIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
    <path d="M4 2.2v9.6a.5.5 0 0 0 .77.42l7.2-4.8a.5.5 0 0 0 0-.84l-7.2-4.8A.5.5 0 0 0 4 2.2Z" />
  </svg>
);
