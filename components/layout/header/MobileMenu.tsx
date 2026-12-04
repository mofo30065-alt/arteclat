"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import {
  IconChevronLeft,
  IconChevronRight,
  IconHeart,
  IconUser,
  IconWhatsApp,
} from "@/components/ui/icons";
import type { ResolvedHeaderMenu } from "./types";

type MobileMenuProps = {
  open: boolean;
  onClose: () => void;
  menus: ResolvedHeaderMenu[];
  whatsapp: string | null;
};

/**
 * Menu mobile (spec 7.4) : tiroir plein écran depuis la gauche avec les 5 entrées ;
 * toucher une entrée fait glisser un sous-panneau (liens + visuels) avec « ‹ Retour ».
 * En bas : compte, favoris et WhatsApp (si un numéro est renseigné).
 */
export function MobileMenu({ open, onClose, menus, whatsapp }: MobileMenuProps) {
  const [active, setActive] = useState<number | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const entryRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lastEntry = useRef<number | null>(null);

  // Fermeture : retour au premier niveau pour la prochaine ouverture.
  const close = () => {
    lastEntry.current = null;
    setActive(null);
    onClose();
  };

  // Focus sur « Retour » à l'ouverture d'un sous-panneau, puis retour sur l'entrée d'origine.
  useEffect(() => {
    if (active !== null) backRef.current?.focus({ preventScroll: true });
    else if (lastEntry.current !== null)
      entryRefs.current[lastEntry.current]?.focus({ preventScroll: true });
  }, [active]);

  const menu = active !== null ? menus[active] : null;

  return (
    <Drawer open={open} onClose={close} side="left" label="Menu" className="drawer-full">
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center border-b border-border px-4">
          <Image src="/brand/svg/logo-horizontal-noir.svg" alt="" width={90} height={35} />
        </div>

        <div className="relative flex-1 overflow-hidden">
          <div data-active={active !== null} className="mobile-levels flex h-full w-[200%]">
            <nav
              aria-label="Menu principal"
              className="h-full w-1/2 overflow-y-auto"
              inert={active !== null}
            >
              <ul>
                {menus.map((m, i) => (
                  <li key={m.label} className="border-b border-border">
                    <button
                      ref={(el) => {
                        entryRefs.current[i] = el;
                      }}
                      type="button"
                      onClick={() => {
                        lastEntry.current = i;
                        setActive(i);
                      }}
                      className="flex w-full items-center justify-between px-5 py-4 text-left text-[13px] uppercase tracking-[0.1em] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text"
                    >
                      {m.label}
                      <IconChevronRight size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="h-full w-1/2 overflow-y-auto" inert={active === null}>
              {menu && (
                <div className="px-5 pb-8">
                  <button
                    ref={backRef}
                    type="button"
                    onClick={() => setActive(null)}
                    className="-ml-2 flex items-center gap-1 py-4 text-[13px] focus-visible:outline-2 focus-visible:outline-text"
                  >
                    <IconChevronLeft size={18} /> Retour
                  </button>
                  <p className="mb-4 font-heading text-lg uppercase tracking-[0.06em]">
                    {menu.label}
                  </p>
                  {menu.columns.map((col, c) => (
                    <div key={c} className="mb-5">
                      {col.title && (
                        <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.1em]">
                          {col.title}
                        </p>
                      )}
                      <ul className="space-y-1">
                        {col.links.map((link) => (
                          <li key={link.href + link.label}>
                            <Link
                              href={link.href}
                              onClick={close}
                              className="block py-1.5 text-[15px]"
                            >
                              – {link.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {menu.text && <p className="mb-5 text-[15px] text-text-muted">{menu.text}</p>}
                  <Link
                    href={menu.href}
                    onClick={close}
                    className="text-[12px] font-semibold uppercase tracking-[0.1em] underline underline-offset-4"
                  >
                    Tout voir
                  </Link>
                  {menu.visuals.length > 0 && (
                    <ul className="mt-6 grid grid-cols-2 gap-4">
                      {menu.visuals.map((v) => (
                        <li key={v.href + v.title}>
                          <Link href={v.href} onClick={close} className="block">
                            <div className="relative aspect-[5/4] bg-bg">
                              {v.imageUrl && (
                                <Image
                                  src={v.imageUrl}
                                  alt=""
                                  fill
                                  sizes="50vw"
                                  className="object-cover"
                                />
                              )}
                            </div>
                            <p className="mt-2 text-[11px] uppercase tracking-[0.1em]">{v.title}</p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <ul className="grid gap-1 border-t border-border p-4 text-[14px]">
          <li>
            <Link href="/compte" onClick={close} className="flex items-center gap-3 py-2">
              <IconUser size={20} /> Mon compte
            </Link>
          </li>
          <li>
            <Link href="/favoris" onClick={close} className="flex items-center gap-3 py-2">
              <IconHeart size={20} /> Mes favoris
            </Link>
          </li>
          {whatsapp && (
            <li>
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 py-2"
              >
                <IconWhatsApp size={20} /> Nous écrire sur WhatsApp
              </a>
            </li>
          )}
        </ul>
      </div>
    </Drawer>
  );
}
