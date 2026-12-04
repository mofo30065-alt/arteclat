"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/Button";
import { IconHeart, IconWhatsApp } from "@/components/ui/icons";
import { Price } from "@/components/ui/Price";
import { addToCart, openCart } from "@/lib/cart/store";
import { toggleFavorite, useLocalList } from "@/lib/catalog/local-lists";

type Variant = { id: string; label: string; priceCents: number };

type PurchaseState = {
  variants: Variant[];
  variantId: string | null;
  setVariantId: (id: string) => void;
  priceCents: number;
  compareAtCents: number | null;
};

const PurchaseContext = createContext<PurchaseState | null>(null);

function usePurchase() {
  const ctx = useContext(PurchaseContext);
  if (!ctx) throw new Error("Composant d'achat hors de <PurchaseProvider>.");
  return ctx;
}

/**
 * État partagé de la colonne d'achat : le format de tirage choisi (D14) change le prix affiché
 * en haut de la colonne et celui de la barre d'achat mobile.
 */
export function PurchaseProvider({
  variants,
  priceCents,
  compareAtCents,
  children,
}: {
  variants: Variant[];
  priceCents: number;
  compareAtCents: number | null;
  children: ReactNode;
}) {
  const [variantId, setVariantId] = useState<string | null>(variants[0]?.id ?? null);
  const variant = variants.find((v) => v.id === variantId);
  return (
    <PurchaseContext
      value={{
        variants,
        variantId,
        setVariantId,
        priceCents: variant?.priceCents ?? priceCents,
        compareAtCents: variant ? null : compareAtCents,
      }}
    >
      {children}
    </PurchaseContext>
  );
}

/** « Prix : 450 € » (10.1, point 3), mis à jour selon le format choisi. */
export function ArtworkPrice({ note }: { note: string }) {
  const { priceCents, compareAtCents } = usePurchase();
  return (
    <div className="mt-3">
      <p className="flex items-baseline gap-3">
        <span className="text-[12px] text-text-muted">Prix :</span>
        <span className="text-[20px]" aria-live="polite">
          <Price cents={priceCents} compareAtCents={compareAtCents} />
        </span>
      </p>
      <p className="mt-1 text-[12px] text-text-muted">{note}</p>
    </div>
  );
}

type PanelProps = {
  slug: string;
  title: string;
  /** Quantité commandable : 0 si réservée ou vendue, 1 pour une pièce unique, stock d'une édition. */
  maxQty: number;
  status: "available" | "reserved" | "sold";
  whatsappHref: string | null;
};

/**
 * Bloc d'achat (10.1, points 9 à 12) : format de tirage, quantité (éditions), « Ajouter au panier »,
 * « Ajouter à ma sélection », question WhatsApp ; barre d'achat collante sur mobile (10.3).
 */
export function PurchasePanel({ slug, title, maxQty, status, whatsappHref }: PanelProps) {
  const { variants, variantId, setVariantId, priceCents } = usePurchase();
  const [qty, setQty] = useState(1);
  const [pending, setPending] = useState(false);
  const favorites = useLocalList("favorites");
  const isFavorite = favorites.includes(slug);
  const buttonRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  const id = useId();
  const available = status === "available" && maxQty > 0;

  // Barre d'achat mobile : visible quand le bouton principal est passé au-dessus de l'écran.
  // Écoute du défilement plutôt qu'IntersectionObserver : un saut direct de « sous l'écran » à
  // « au-dessus » (ancre, défilement rapide) ne déclencherait aucun changement d'intersection.
  useEffect(() => {
    const el = buttonRef.current;
    if (!el || !available) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setShowBar(el.getBoundingClientRect().bottom < 0));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [available]);

  useEffect(() => {
    const root = document.documentElement;
    if (showBar) root.dataset.buyBar = "true";
    else delete root.dataset.buyBar;
    return () => {
      delete root.dataset.buyBar;
    };
  }, [showBar]);

  const add = () => {
    if (!available || pending) return;
    setPending(true);
    // Court indicateur de chargement, puis ouverture du tiroir panier (6.11).
    window.setTimeout(() => {
      addToCart({ slug, variantId, qty }, maxQty);
      setPending(false);
      openCart();
    }, 350);
  };

  const label = available
    ? "Ajouter au panier"
    : status === "sold"
      ? "Œuvre vendue"
      : "Œuvre réservée";

  return (
    <div className="mt-8 space-y-4">
      {variants.length > 0 && available && (
        <fieldset>
          <legend className="mb-3 text-[14px] font-bold">Format de tirage</legend>
          <div className="space-y-2">
            {variants.map((v) => (
              <label
                key={v.id}
                className="flex cursor-pointer items-center justify-between gap-4 rounded-[6px] border border-border bg-bg-alt px-4 py-3 text-[14px] has-checked:border-text has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-text"
              >
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name={`${id}-format`}
                    value={v.id}
                    checked={variantId === v.id}
                    onChange={() => setVariantId(v.id)}
                    className="size-4 accent-text"
                  />
                  {v.label}
                </span>
                <Price cents={v.priceCents} />
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {available && maxQty > 1 && (
        <label className="flex items-center gap-3 text-[14px]">
          <span className="font-bold">Quantité</span>
          <select
            value={qty}
            onChange={(e) => setQty(Number(e.target.value))}
            className="h-12 w-20 rounded-[6px] border border-border bg-bg-alt px-3"
          >
            {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}

      <div ref={buttonRef}>
        <Button fullWidth onClick={add} disabled={!available} aria-busy={pending || undefined}>
          {pending ? (
            <>
              <span
                aria-hidden="true"
                className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
              />
              Ajout en cours…
            </>
          ) : (
            label
          )}
        </Button>
      </div>

      <Button
        variant="secondary"
        fullWidth
        aria-pressed={isFavorite}
        onClick={() => toggleFavorite(slug)}
      >
        <span className="inline-flex items-center gap-2">
          <IconHeart size={20} fill={isFavorite ? "currentColor" : "none"} />
          {isFavorite ? "Dans ma sélection" : "Ajouter à ma sélection"}
        </span>
      </Button>

      {whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[6px] border border-[#1f8a4c]/60 text-[15px] text-[#1a6e3e] transition-colors hover:bg-[#25d366]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          <IconWhatsApp size={20} />
          Une question sur cette œuvre ?
          <span className="sr-only">(WhatsApp, nouvelle fenêtre)</span>
        </a>
      )}

      {available && (
        <div
          data-visible={showBar}
          aria-hidden={!showBar}
          inert={!showBar}
          className="buy-bar fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-border bg-bg-alt px-4 py-3 lg:hidden"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] uppercase tracking-[0.06em] text-text-muted">
              {title}
            </p>
            <p className="text-[16px]">
              <Price cents={priceCents} />
            </p>
          </div>
          <Button onClick={add} className="shrink-0 px-5" aria-busy={pending || undefined}>
            {pending ? "Ajout…" : "Ajouter au panier"}
          </Button>
        </div>
      )}
    </div>
  );
}
