"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { IconChevronLeft, IconChevronRight, IconClose } from "@/components/ui/icons";

export type LightboxImage = { src: string; alt: string };

type View = { scale: number; x: number; y: number };
const RESET: View = { scale: 1, x: 0, y: 0 };
const MAX_SCALE = 4;

const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(1, s));

const control =
  "grid size-11 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-30";

/**
 * Visionneuse plein écran (spec 10.1) : zoom à la molette, au pincement, au double clic ou aux
 * boutons ; image déplaçable une fois zoomée ; flèches (boutons, clavier, glissement) ; Échap.
 * Bâtie sur `<dialog>` modal : focus piégé, page inerte, focus rendu à l'image à la fermeture.
 */
export function Lightbox({
  images,
  index,
  onIndexChange,
  onClose,
}: {
  images: LightboxImage[];
  index: number | null;
  onIndexChange: (i: number) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(RESET);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; scale: number; startX: number; moved: boolean } | null>(
    null,
  );
  const open = index !== null;
  const count = images.length;
  const image = open ? images[index] : null;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Chaque nouvelle image s'affiche en entier (ajustement d'état pendant le rendu).
  const [shown, setShown] = useState(index);
  if (shown !== index) {
    setShown(index);
    setView(RESET);
  }

  const go = (delta: number) => {
    if (index === null || count < 2) return;
    onIndexChange((index + delta + count) % count);
  };

  /** Zoom autour d'un point de l'écran (coordonnées relatives au centre de la scène). */
  const zoomAt = (next: number, cx = 0, cy = 0) =>
    setView((v) => {
      const scale = clampScale(next);
      if (scale === 1) return RESET;
      const k = scale / v.scale;
      return { scale, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
    });

  const center = (clientX: number, clientY: number) => {
    const r = stage.current?.getBoundingClientRect();
    return r
      ? { x: clientX - r.left - r.width / 2, y: clientY - r.top - r.height / 2 }
      : { x: 0, y: 0 };
  };

  const onWheel = (e: WheelEvent) => {
    const c = center(e.clientX, e.clientY);
    zoomAt(view.scale * Math.exp(-e.deltaY * 0.0015), c.x, c.y);
  };

  const onPointerDown = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    gesture.current =
      pts.length === 2
        ? {
            dist: Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y),
            scale: view.scale,
            startX: 0,
            moved: true,
          }
        : { dist: 0, scale: view.scale, startX: e.clientX, moved: false };
  };

  const onPointerMove = (e: PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (pts.length === 2 && g?.dist) {
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      const mid = center((pts[0]!.x + pts[1]!.x) / 2, (pts[0]!.y + pts[1]!.y) / 2);
      zoomAt(g.scale * (dist / g.dist), mid.x, mid.y);
    } else if (pts.length === 1 && view.scale > 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      if (g) g.moved = true;
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      // Glissement horizontal sans zoom : image suivante ou précédente.
      if (g && !g.moved && view.scale === 1) {
        const dx = e.clientX - g.startX;
        if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
      }
      gesture.current = null;
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Visionneuse de photos"
      className="lightbox"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => open && onClose()}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        else if (e.key === "ArrowLeft") go(-1);
        else if (e.key === "+" || e.key === "=") zoomAt(view.scale * 1.5);
        else if (e.key === "-") zoomAt(view.scale / 1.5);
        else return;
        e.preventDefault();
      }}
    >
      {image && (
        <>
          <div
            ref={stage}
            className="absolute inset-0 touch-none select-none overflow-hidden"
            onWheel={onWheel}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onDoubleClick={(e) => {
              const c = center(e.clientX, e.clientY);
              zoomAt(view.scale > 1 ? 1 : 2.5, c.x, c.y);
            }}
            style={{ cursor: view.scale > 1 ? "grab" : "zoom-in" }}
          >
            <div
              className="absolute inset-4 sm:inset-12"
              style={{
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
                transformOrigin: "center",
              }}
            >
              <Image
                key={image.src}
                src={image.src}
                alt={image.alt}
                fill
                sizes="100vw"
                quality={90}
                draggable={false}
                className="object-contain"
              />
            </div>
          </div>

          <p
            className="absolute left-4 top-4 rounded-full bg-black/50 px-3 py-1 text-[13px] text-white"
            aria-live="polite"
          >
            {index! + 1} / {count}
          </p>
          <div className="absolute right-4 top-4 flex gap-2">
            <button
              type="button"
              className={control}
              onClick={() => zoomAt(view.scale / 1.5)}
              disabled={view.scale <= 1}
              aria-label="Dézoomer"
            >
              <span aria-hidden="true" className="text-xl leading-none">
                −
              </span>
            </button>
            <button
              type="button"
              className={control}
              onClick={() => zoomAt(view.scale * 1.5)}
              disabled={view.scale >= MAX_SCALE}
              aria-label="Zoomer"
            >
              <span aria-hidden="true" className="text-xl leading-none">
                +
              </span>
            </button>
            <button
              type="button"
              className={control}
              onClick={onClose}
              aria-label="Fermer la visionneuse"
              autoFocus
            >
              <IconClose />
            </button>
          </div>
          {count > 1 && (
            <>
              <button
                type="button"
                className={`${control} absolute left-4 top-1/2 -translate-y-1/2`}
                onClick={() => go(-1)}
                aria-label="Photo précédente"
              >
                <IconChevronLeft />
              </button>
              <button
                type="button"
                className={`${control} absolute right-4 top-1/2 -translate-y-1/2`}
                onClick={() => go(1)}
                aria-label="Photo suivante"
              >
                <IconChevronRight />
              </button>
            </>
          )}
        </>
      )}
    </dialog>
  );
}
