"use client";

import Link from "next/link";
import { useState } from "react";
import { CartLineItem } from "@/components/cart/CartLineItem";
import { CartNote } from "@/components/cart/CartNote";
import { Drawer } from "@/components/ui/Drawer";
import { useCartLines } from "@/lib/cart/useCartLines";
import { formatPrice } from "@/lib/money";

export type CartSettings = {
  shippingCents: number;
  reservationDays: number;
  /** Option « Carte bancaire ou prépayée — bientôt disponible » (D34). */
  cardSoon: boolean;
};

/** Moyens de paiement, indiqués avant la commande (spec 14.1, D34). */
export function PaymentMethodsNote({ settings }: { settings: CartSettings }) {
  return (
    <p className="text-[13px] leading-snug text-text-muted">
      Paiement sécurisé par virement bancaire
      {settings.cardSoon ? " (carte bancaire bientôt disponible)" : ""} — votre œuvre est réservée à
      votre nom pendant {settings.reservationDays} jours après la commande.
    </p>
  );
}

/**
 * Tiroir panier (spec 6.10, 12.3, capture 17). Les lignes sont relues côté serveur à chaque
 * ouverture et à chaque changement : prix à jour, œuvre devenue réservée ou vendue annoncée
 * puis retirée.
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
  const { items, lines, loading, notices, clearNotices, subtotal } = useCartLines(open);

  // Les messages de retrait sont lus une fois, puis effacés à la fermeture.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) clearNotices();
  }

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
              Découvrir les nouveautés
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
                <CartLineItem key={`${l.slug}:${l.variantId}`} line={l} onNavigate={onClose} />
              ))}
              <li className="py-4">
                <CartNote />
              </li>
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
              <PaymentMethodsNote settings={settings} />
              <Link
                href="/commande"
                onClick={onClose}
                className="flex h-12 w-full items-center justify-center rounded-[6px] bg-btn-bg px-6 text-[13px] font-semibold uppercase tracking-[0.1em] text-btn-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
              >
                Passer la commande · {formatPrice(total)}
              </Link>
              <p className="text-center">
                <Link
                  href="/panier"
                  onClick={onClose}
                  className="text-[13px] underline underline-offset-4 hover:text-text-muted"
                >
                  Voir le panier
                </Link>
              </p>
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
}
