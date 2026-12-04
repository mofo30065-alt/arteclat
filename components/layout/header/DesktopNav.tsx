"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, type CSSProperties } from "react";
import type { ResolvedHeaderMenu } from "./types";

type DesktopNavProps = {
  menus: ResolvedHeaderMenu[];
  openIndex: number | null;
  setOpenIndex: (i: number | null) => void;
};

const OPEN_DELAY = 100;
const CLOSE_DELAY = 200;

/**
 * Navigation principale et méga-menus (spec 7.2, 7.3, 6.8).
 * Ouverture au survol (100 ms) ou au clic / clavier (bouton à `aria-expanded`),
 * fermeture à la sortie de la souris (200 ms), sur Échap (le focus revient au bouton)
 * ou quand le focus quitte la navigation. Liens en cascade (40 ms), visuels juste après.
 */
export function DesktopNav({ menus, openIndex, setOpenIndex }: DesktopNavProps) {
  const timer = useRef<number | undefined>(undefined);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const navRef = useRef<HTMLElement>(null);
  const baseId = useId();

  const schedule = (next: number | null, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpenIndex(next), delay);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const current = openIndex;
      setOpenIndex(null);
      buttons.current[current]?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openIndex, setOpenIndex]);

  return (
    <nav
      ref={navRef}
      aria-label="Navigation principale"
      className="hidden lg:block"
      onMouseLeave={() => schedule(null, CLOSE_DELAY)}
      onBlur={(e) => {
        if (!navRef.current?.contains(e.relatedTarget as Node | null)) setOpenIndex(null);
      }}
    >
      <ul className="flex flex-wrap items-center gap-x-8 gap-y-1">
        {menus.map((menu, i) => {
          const open = openIndex === i;
          const panelId = `${baseId}-panel-${i}`;
          return (
            <li key={menu.label} onMouseEnter={() => schedule(i, OPEN_DELAY)}>
              <button
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => {
                  window.clearTimeout(timer.current);
                  setOpenIndex(open ? null : i);
                }}
                className={`relative py-3 text-[12px] uppercase tracking-[0.1em] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:bg-text after:transition-transform after:duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text motion-reduce:after:transition-none ${
                  open ? "after:scale-x-100" : "after:scale-x-0 hover:after:scale-x-100"
                }`}
              >
                {menu.label}
              </button>
              <MegaPanel id={panelId} menu={menu} open={open} />
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MegaPanel({ id, menu, open }: { id: string; menu: ResolvedHeaderMenu; open: boolean }) {
  const linkCount = menu.columns.reduce((n, c) => n + c.links.length + (c.title ? 1 : 0), 0) + 1;
  const visuals = menu.visuals.slice(0, 4);
  let i = 0;
  const step = () => ({ "--i": i++ }) as CSSProperties;

  return (
    <div
      id={id}
      data-open={open}
      className="mega-panel absolute inset-x-0 top-full border-t border-border bg-bg-alt"
    >
      <div className="flex gap-10 px-12 pb-10 pt-8">
        <div className="w-48 shrink-0 space-y-6">
          {menu.columns.map((col, c) => (
            <div key={c}>
              {col.title && (
                <p
                  className="mega-item mb-3 text-[12px] font-bold uppercase tracking-[0.1em]"
                  style={step()}
                >
                  {col.title}
                </p>
              )}
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={link.href + link.label} className="mega-item" style={step()}>
                    <Link
                      href={link.href}
                      className="text-[14px] text-text-muted hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-text"
                    >
                      – {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {menu.text && (
            <p className="mega-item max-w-xs text-[14px] text-text-muted" style={step()}>
              {menu.text}
            </p>
          )}
          <p className="mega-item" style={step()}>
            <Link
              href={menu.href}
              className="text-[12px] font-semibold uppercase tracking-[0.1em] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-text"
            >
              Tout voir
            </Link>
          </p>
        </div>

        {visuals.length > 0 && (
          <ul
            className="grid flex-1 gap-6"
            style={{
              gridTemplateColumns: `repeat(${Math.max(visuals.length, 3)}, minmax(0, 1fr))`,
            }}
          >
            {visuals.map((v, n) => (
              <li
                key={v.href + v.title}
                className="mega-item"
                style={{ "--i": linkCount + n } as CSSProperties}
              >
                <Link
                  href={v.href}
                  className="group block text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text"
                >
                  <div className="relative aspect-[5/4] overflow-hidden bg-bg">
                    {v.imageUrl && (
                      <Image
                        src={v.imageUrl}
                        alt=""
                        fill
                        sizes="(min-width: 1280px) 20vw, 25vw"
                        className="object-cover transition-transform duration-600 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                      />
                    )}
                  </div>
                  <p className="mt-3 text-[12px] uppercase tracking-[0.1em]">{v.title}</p>
                  {v.subtitle && <p className="mt-1 text-[13px] text-text-muted">{v.subtitle}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
