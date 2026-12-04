"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FavoriteButton } from "@/components/catalog/FavoriteButton";
import { Lightbox, type LightboxImage } from "./Lightbox";

export type GalleryImage = LightboxImage & { width: number; height: number };

/**
 * Galerie de la fiche œuvre (spec 10.1, 10.3).
 * - Bureau : miniatures verticales à gauche (bordure noire sur l'active), grande image à ses
 *   proportions réelles, cœur en bas à gauche de l'image.
 * - Mobile : carrousel plein largeur au doigt (défilement aimanté) avec points.
 * Un seul jeu d'images : le même rail horizontal sert aux deux, piloté par les miniatures sur
 * ordinateur. Un clic sur l'image ouvre la visionneuse plein écran.
 */
export function ArtworkGallery({
  images,
  slug,
  title,
}: {
  images: GalleryImage[];
  slug: string;
  title: string;
}) {
  const [active, setActive] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const track = useRef<HTMLUListElement>(null);
  const count = images.length;
  // Hauteur du carrousel mobile : celle de la 1re photo (sans vide autour), entre 3/5 et 5/4 de
  // la largeur ; les autres photos s'y ajustent.
  const first = images[0];
  const stageRatio = first ? Math.min(1.25, Math.max(0.6, first.height / first.width)) : 1;

  // L'image active suit le défilement du rail (doigt sur mobile, miniatures sur ordinateur).
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
        setActive(Math.min(count - 1, Math.max(0, i)));
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [count]);

  const goTo = (i: number) => {
    const el = track.current;
    setActive(i);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };

  if (!count) {
    return (
      <div className="artwork-stage grid place-items-center bg-border/40 text-text-muted">
        Photo à venir
      </div>
    );
  }

  return (
    <div className="flex gap-6 xl:gap-10">
      {count > 1 && (
        <ul
          className="hidden w-[60px] shrink-0 flex-col gap-3 lg:flex"
          aria-label="Photos de l'œuvre"
        >
          {images.map((img, i) => (
            <li key={img.src}>
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Afficher la photo ${i + 1} sur ${count}`}
                aria-current={i === active ? "true" : undefined}
                className={`block w-full border p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text ${
                  i === active ? "border-text" : "border-transparent hover:border-border"
                }`}
              >
                <Image
                  src={img.src}
                  alt=""
                  width={img.width}
                  height={img.height}
                  sizes="60px"
                  className="h-auto w-full"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative min-w-0 flex-1">
        <ul
          ref={track}
          className="artwork-track"
          style={{ "--stage-ratio": stageRatio } as CSSProperties}
          aria-label={count > 1 ? `Photos de l'œuvre, ${count} photos` : undefined}
        >
          {images.map((img, i) => (
            <li
              key={img.src}
              className="artwork-stage"
              aria-hidden={i !== active ? true : undefined}
              aria-roledescription={count > 1 ? "diapositive" : undefined}
            >
              <div
                className="artwork-frame"
                style={{ "--ratio": img.width / img.height } as CSSProperties}
              >
                <button
                  type="button"
                  onClick={() => setViewer(i)}
                  tabIndex={i === active ? 0 : -1}
                  aria-label={`Agrandir la photo ${i + 1} sur ${count} : ${img.alt}`}
                  className="relative block size-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text"
                >
                  <Image
                    src={img.src}
                    alt={img.alt}
                    fill
                    sizes="(min-width: 1024px) 55vw, 100vw"
                    loading={i === 0 ? "eager" : undefined}
                    fetchPriority={i === 0 ? "high" : undefined}
                    className="object-contain"
                  />
                </button>
                {i === active && (
                  <div className="absolute bottom-3 left-3 z-10">
                    <FavoriteButton slug={slug} title={title} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>

        {count > 1 && (
          <div className="mt-4 flex justify-center gap-2 lg:hidden">
            {images.map((img, i) => (
              <button
                key={img.src}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Afficher la photo ${i + 1} sur ${count}`}
                aria-current={i === active ? "true" : undefined}
                className="grid size-6 place-items-center"
              >
                <span
                  className={`block size-2 rounded-full transition-colors ${
                    i === active ? "bg-text" : "bg-border"
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <Lightbox
        images={images}
        index={viewer}
        onIndexChange={(i) => {
          setViewer(i);
          goTo(i);
        }}
        onClose={() => setViewer(null)}
      />
    </div>
  );
}
