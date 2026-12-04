"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { getCartLines, type CartLine } from "@/lib/cart/actions";
import { removeFromCart, setCartQty, useCart } from "@/lib/cart/store";
import { formatPrice } from "@/lib/money";

export type CartSettings = {
  shippingCents: number;
  reservationDays: number;
  /** Option « Carte bancaire ou prépayée — bientôt disponible » (D34). */
  cardSoon: boolean;
};

const UNAVAILABLE: Record<NonNullable<CartLine["unavailable"]>, string> = {
  reserved:
    "Cette œuvre vient d'être réservée par un autre collectionneur. Elle a été retirée de votre panier.",
  sold: "Cette œuvre vient d'être vendue. Elle a été retirée de votre panier.",
  removed: "Cette œuvre n'est plus proposée à la vente. Elle a été retirée de votre panier.",
};

/**
 * Tiroir panier (spec 6.10, 12.3). Les lignes sont relues côté serveur à chaque ouverture et à
 * chaque changement : prix à jour, œuvre devenue réservée ou vendue annoncée puis retirée.
 * Le checkout (bouton « Passer la commande ») arrive en phase 7.
 */
export function CartDrawer({
  open,
  onClose,
  settings,
}: {
  open: boolean;
  onClose: () => void;
  settings: CartSettings;
}) {
  const items = useCart();
  const key = JSON.stringify(items);
  const [result, setResult] = useState<{ key: string; lines: CartLine[] } | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const request = useRef(0);

  useEffect(() => {
    if (!open) return;
    const id = ++request.current;
    getCartLines(JSON.parse(key)).then(
      (lines) => {
        if (id !== request.current) return;
        const gone = lines.filter((l) => l.unavailable);
        if (gone.length) {
          setNotices((n) => [
            ...n,
            ...gone.map((l) => `${l.title} : ${UNAVAILABLE[l.unavailable!]}`),
          ]);
          gone.forEach((l) => removeFromCart(l));
        }
        // Quantité ramenée au stock disponible.
        lines
          .filter((l) => !l.unavailable)
          .forEach((l) => {
            const stored = (
              JSON.parse(key) as { slug: string; variantId: string | null; qty: number }[]
            ).find((i) => i.slug === l.slug && i.variantId === l.variantId);
            if (stored && stored.qty !== l.qty) setCartQty(l, l.qty);
          });
        setResult({ key, lines: lines.filter((l) => !l.unavailable) });
      },
      () => id === request.current && setResult({ key, lines: [] }),
    );
  }, [open, key]);

  // Les messages de retrait sont lus une fois, puis effacés à la fermeture.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) setNotices([]);
  }

  const lines = (result?.lines ?? []).filter((l) =>
    items.some((i) => i.slug === l.slug && i.variantId === l.variantId),
  );
  const loading = items.length > 0 && result?.key !== key && lines.length === 0;
  const subtotal = lines.reduce((s, l) => s + l.unitCents * l.qty, 0);
  const total = subtotal + (lines.length ? settings.shippingCents : 0);

  return (
    <Drawer open={open} onClose={onClose} side="right" label="Panier">
      <div className="flex h-full flex-col">
        <p className="px-6 pb-4 pt-6 font-heading text-lg uppercase tracking-[0.06em]">
          Panier
          {items.length > 0 && (
            <span className="ml-2 text-[13px] normal-case tracking-normal text-text-muted">
              ({items.reduce((n, i) => n + i.qty, 0)})
            </span>
          )}
        </p>

        <div role="status" aria-live="polite" className="px-6">
          {notices.map((n) => (
            <p
              key={n}
              className="mb-3 rounded-[6px] border border-warning/30 bg-warning/10 p-3 text-[14px]"
            >
              {n}
            </p>
          ))}
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-24 text-center">
            <p className="text-text-muted">Votre panier est vide.</p>
            <Link
              href="/collections/nouveautes"
              onClick={onClose}
              className="inline-flex h-12 items-center rounded-[6px] bg-btn-bg px-8 text-[13px] font-semibold uppercase tracking-[0.1em] text-btn-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            >
              Découvrir les œuvres
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto border-t border-border px-6" aria-busy={loading}>
              {loading && (
                <li aria-hidden="true" className="flex gap-4 py-5">
                  <div className="skeleton size-20" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-1/2" />
                    <div className="skeleton h-4 w-3/4" />
                  </div>
                </li>
              )}
              {lines.map((l) => (
                <li
                  key={`${l.slug}:${l.variantId}`}
                  className="flex gap-4 border-b border-border py-5"
                >
                  <div className="relative grid size-20 shrink-0 place-items-center bg-bg">
                    {l.image && (
                      <Image
                        src={l.image.src}
                        alt=""
                        width={l.image.width}
                        height={l.image.height}
                        sizes="80px"
                        className="max-h-20 w-auto object-contain"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-[14px]">
                    <p className="font-bold uppercase tracking-[0.04em]">{l.artist}</p>
                    <p>
                      <Link href={l.href} onClick={onClose} className="hover:underline">
                        {l.title}
                      </Link>
                    </p>
                    {l.variantLabel && <p className="text-text-muted">{l.variantLabel}</p>}
                    <p className="mt-1">{formatPrice(l.unitCents)}</p>
                    <div className="mt-2 flex items-center gap-4">
                      {l.max > 1 && (
                        <label className="flex items-center gap-2 text-[13px]">
                          <span>Quantité</span>
                          <select
                            value={l.qty}
                            onChange={(e) => setCartQty(l, Number(e.target.value))}
                            className="h-9 rounded-[6px] border border-border bg-bg-alt px-2"
                          >
                            {Array.from({ length: l.max }, (_, i) => i + 1).map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={() => removeFromCart(l)}
                        className="text-[13px] underline underline-offset-4 hover:text-text-muted"
                        aria-label={`Supprimer « ${l.title} » du panier`}
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-3 border-t border-border bg-bg-alt px-6 py-5 text-[14px]">
              <p className="flex justify-between">
                <span>Sous-total</span>
                <span>{formatPrice(subtotal)}</span>
              </p>
              <p className="flex justify-between">
                <span>Livraison assurée</span>
                <span>{formatPrice(settings.shippingCents)}</span>
              </p>
              {/* Moyens de paiement indiqués avant la commande (spec 14.1, D34). */}
              <p className="text-[13px] leading-snug text-text-muted">
                Paiement sécurisé par virement bancaire
                {settings.cardSoon ? " (carte bancaire bientôt disponible)" : ""} — votre œuvre est
                réservée à votre nom pendant {settings.reservationDays} jours après la commande.
              </p>
              <Link
                href="/commande"
                onClick={onClose}
                className="flex h-12 w-full items-center justify-center rounded-[6px] bg-btn-bg px-6 text-[13px] font-semibold uppercase tracking-[0.1em] text-btn-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
              >
                Passer la commande · {formatPrice(total)}
              </Link>
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
}
