"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CartDrawer, type CartSettings } from "@/components/cart/CartDrawer";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { IconBag, IconHeart, IconMenu, IconSearch, IconUser } from "@/components/ui/icons";
import { onOpenCart, useCart } from "@/lib/cart/store";
import { useLocalList } from "@/lib/catalog/local-lists";
import { DesktopNav } from "./DesktopNav";
import { MobileMenu } from "./MobileMenu";
import { SearchPanel } from "./SearchPanel";
import type { ResolvedHeaderMenu } from "./types";

type HeaderShellProps = {
  menus: ResolvedHeaderMenu[];
  announcements: string[];
  whatsapp: string | null;
  cart: CartSettings;
};

type Panel = "menu" | "search" | "cart" | null;

const iconButton =
  "relative grid size-11 place-items-center rounded-full hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text";

/**
 * En-tête du site (spec 7.1–7.4) : bandeau d'annonce, logo, navigation, icônes.
 * Collant et « intelligent » (6.5) : se masque en défilant vers le bas, réapparaît dès
 * qu'on remonte ; reste visible tant qu'un méga-menu est ouvert.
 */
export function HeaderShell({ menus, announcements, whatsapp, cart }: HeaderShellProps) {
  const [megaIndex, setMegaIndex] = useState<number | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  const pathname = usePathname();

  // Toute navigation ferme les menus et tiroirs (état ajusté pendant le rendu).
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setMegaIndex(null);
    setPanel(null);
  }

  useEffect(() => {
    // Repère pour les tests de parcours : l'en-tête est interactif.
    document.documentElement.dataset.hydrated = "true";
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY.current;
        if (Math.abs(delta) > 4) {
          setHidden(delta > 0 && y > 140);
          lastY.current = y;
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const favoriteCount = useLocalList("favorites").length;
  const cartCount = useCart().reduce((n, i) => n + i.qty, 0);

  // Ajout au panier depuis une fiche (6.11) : le tiroir s'ouvre et le compteur fait un rebond.
  const [bump, setBump] = useState(0);
  useEffect(
    () =>
      onOpenCart(() => {
        setMegaIndex(null);
        setPanel("cart");
        setBump((b) => b + 1);
      }),
    [],
  );
  const megaOpen = megaIndex !== null;
  const isHidden = hidden && !megaOpen;

  // Hauteur visible de l'en-tête, pour les éléments collés juste dessous (barre des collections).
  const shellRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () =>
      root.style.setProperty("--header-offset", isHidden ? "0px" : `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isHidden]);

  return (
    <>
      <div
        ref={shellRef}
        data-hidden={isHidden}
        className="site-header sticky top-0 z-40 transition-transform duration-300 ease-out data-[hidden=true]:-translate-y-full motion-reduce:transition-none"
        style={{ viewTransitionName: "site-header" }}
      >
        <AnnouncementBar messages={announcements} />
        <header className="relative border-b border-border bg-bg-alt">
          <div className="flex min-h-16 items-center gap-6 px-4 sm:px-8 lg:min-h-[84px] xl:px-12">
            {/* Mobile : menu à gauche */}
            <div className="flex flex-1 lg:hidden">
              <button
                type="button"
                className={`${iconButton} -ml-2`}
                aria-label="Ouvrir le menu"
                aria-haspopup="dialog"
                onClick={() => setPanel("menu")}
              >
                <IconMenu />
              </button>
            </div>

            <Link
              href="/"
              className="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text"
            >
              <Image
                src="/brand/svg/logo-horizontal-noir.svg"
                alt="Art Éclat, retour à l'accueil"
                width={103}
                height={40}
                priority
                className="h-8 w-auto lg:h-10"
              />
            </Link>

            <div className="hidden flex-1 lg:block">
              <DesktopNav menus={menus} openIndex={megaIndex} setOpenIndex={setMegaIndex} />
            </div>

            <div className="flex flex-1 items-center justify-end gap-0.5 lg:flex-none">
              <Link
                href="/compte"
                className={`${iconButton} hidden lg:grid`}
                aria-label="Mon compte"
              >
                <IconUser />
              </Link>
              <button
                type="button"
                className={iconButton}
                aria-label="Rechercher"
                aria-haspopup="dialog"
                onClick={() => setPanel("search")}
              >
                <IconSearch />
              </button>
              <Link
                href="/favoris"
                className={`${iconButton} hidden lg:grid`}
                aria-label={
                  favoriteCount
                    ? `Mes favoris (${favoriteCount} œuvre${favoriteCount > 1 ? "s" : ""})`
                    : "Mes favoris"
                }
              >
                <IconHeart />
                {favoriteCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-text px-1 text-[10px] font-semibold leading-none text-bg-alt"
                  >
                    {favoriteCount > 99 ? "99+" : favoriteCount}
                  </span>
                )}
              </Link>
              <button
                type="button"
                className={`${iconButton} -mr-2 lg:mr-0`}
                aria-label={
                  cartCount ? `Panier (${cartCount} œuvre${cartCount > 1 ? "s" : ""})` : "Panier"
                }
                aria-haspopup="dialog"
                onClick={() => setPanel("cart")}
              >
                <IconBag />
                {cartCount > 0 && (
                  <span
                    key={bump}
                    aria-hidden="true"
                    className="cart-count absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-text px-1 text-[10px] font-semibold leading-none text-bg-alt"
                  >
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Voile léger sous le méga-menu (6.8) */}
          <div
            aria-hidden="true"
            data-open={megaOpen}
            onClick={() => setMegaIndex(null)}
            className="mega-overlay absolute inset-x-0 top-full h-screen bg-black/20"
          />
        </header>
      </div>

      <MobileMenu
        open={panel === "menu"}
        onClose={() => setPanel(null)}
        menus={menus}
        whatsapp={whatsapp}
      />
      <SearchPanel open={panel === "search"} onClose={() => setPanel(null)} />
      <CartDrawer open={panel === "cart"} onClose={() => setPanel(null)} settings={cart} />
    </>
  );
}
