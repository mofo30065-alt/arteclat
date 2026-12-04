"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks/usePrefersReducedMotion";

export type ArgumentView = {
  title: string;
  paragraphs: string[];
  /** URL de l'image de la carte ; à défaut, le logo Art Éclat. */
  image: string | null;
  ctaLabel: string | null;
  href: string | null;
};

/**
 * Arguments au défilement (spec 8.12, 6.14) : grande image de fond assombrie et carte blanche
 * restent fixes pendant que les textes défilent à droite ; la carte change avec le texte actif.
 * Points de navigation à droite. Sur mobile, chaque texte porte sa propre carte.
 */
export function ArgumentsScroll({
  background,
  blocks,
}: {
  background: string | null;
  blocks: ArgumentView[];
}) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const reduce = usePrefersReducedMotion();

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        }
      },
      // Le bloc actif est celui qui traverse le milieu de l'écran.
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const el of refs.current) if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [blocks.length]);

  const goTo = (i: number) =>
    refs.current[i]?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });

  return (
    <section
      aria-label="Pourquoi acheter chez Art Éclat"
      className="relative bg-bg-dark text-white"
    >
      <div className="sticky top-0 h-svh overflow-hidden" aria-hidden="true">
        {background && (
          <Image src={background} alt="" fill sizes="100vw" className="object-cover opacity-30" />
        )}
        <div className="absolute inset-y-0 left-0 hidden w-1/2 items-center justify-center p-12 lg:flex">
          <div className="relative aspect-square w-full max-w-[min(520px,70svh)] bg-bg-alt shadow-[0_20px_60px_rgb(0_0_0/0.35)]">
            {blocks.map((b, i) => (
              <div
                key={b.title}
                className="argument-card absolute inset-0"
                data-active={i === active}
              >
                <CardVisual image={b.image} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="relative -mt-[100svh] lg:ml-[50%] lg:w-1/2">
        {blocks.map((b, i) => (
          <div
            key={b.title}
            ref={(el) => {
              refs.current[i] = el;
            }}
            data-index={i}
            className="flex min-h-svh flex-col items-center justify-center gap-8 px-6 py-16 text-center sm:px-12"
          >
            <div className="relative aspect-square w-full max-w-[320px] bg-bg-alt lg:hidden">
              <CardVisual image={b.image} />
            </div>
            <div className="max-w-[440px]">
              <h3 className="font-heading text-[24px] uppercase tracking-[0.06em] md:text-[30px]">
                {b.title}
              </h3>
              {b.paragraphs.map((p) => (
                <p key={p} className="mt-4 text-[15px] leading-relaxed text-white/90">
                  {p}
                </p>
              ))}
              {b.ctaLabel && b.href && (
                <Link
                  href={b.href}
                  className="relative mt-8 inline-flex h-12 items-center overflow-hidden rounded-[6px] bg-bg-alt px-8 text-[13px] font-semibold uppercase tracking-[0.1em] text-text before:absolute before:inset-0 before:-translate-x-full before:bg-black/6 before:transition-transform before:duration-300 hover:before:translate-x-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:before:transition-none"
                >
                  <span className="relative">{b.ctaLabel}</span>
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      {blocks.length > 1 && (
        <div className="pointer-events-none absolute inset-y-0 right-3 hidden lg:block xl:right-6">
          <div className="pointer-events-auto sticky top-0 flex h-svh flex-col items-center justify-center gap-1">
            {blocks.map((b, i) => (
              <button
                key={b.title}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`${b.title} (${i + 1} sur ${blocks.length})`}
                aria-current={i === active ? "true" : undefined}
                className="grid size-7 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
              >
                <span
                  className={`block size-2 rounded-full transition-colors duration-300 ${
                    i === active ? "bg-white" : "bg-white/40"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function CardVisual({ image }: { image: string | null }) {
  return image ? (
    <Image
      src={image}
      alt=""
      fill
      sizes="(min-width: 1024px) 520px, 320px"
      className="object-contain p-[8%]"
    />
  ) : (
    // Logo de la marque, comme sur la carte du site de référence (capture 09).
    // eslint-disable-next-line @next/next/no-img-element -- SVG local
    <img
      src="/brand/svg/logo-vertical-noir.svg"
      alt=""
      className="absolute inset-0 m-auto h-auto w-[62%]"
    />
  );
}
