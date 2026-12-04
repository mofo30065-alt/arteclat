"use client";

import Link from "next/link";
import { CartLineItem } from "@/components/cart/CartLineItem";
import { CartNote } from "@/components/cart/CartNote";
import { PaymentMethodsNote, type CartSettings } from "@/components/cart/CartDrawer";
import { useCartLines } from "@/lib/cart/useCartLines";
import { formatPrice } from "@/lib/money";

/** Page panier (spec 12.2, 12.3) : même contenu que le tiroir, en pleine page. */
export function CartPageView({
  settings,
  shippingDelay,
}: {
  settings: CartSettings;
  shippingDelay: string;
}) {
  const { items, lines, loading, notices } = useCartLines(true);
  const subtotal = lines.reduce((s, l) => s + l.unitCents * l.qty, 0);
  const total = subtotal + (lines.length ? settings.shippingCents : 0);

  return (
    <>
      <div role="status" aria-live="polite">
        {notices.map((n) => (
          <p
            key={n}
            className="mb-4 rounded-[6px] border border-warning/30 bg-warning/10 p-4 text-[14px]"
          >
            {n}
          </p>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-6 py-16 text-center">
          <p className="text-text-muted">Votre panier est vide.</p>
          <Link
            href="/collections/nouveautes"
            className="inline-flex h-12 items-center rounded-[6px] bg-btn-bg px-8 text-[13px] font-semibold uppercase tracking-[0.1em] text-btn-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            Découvrir les nouveautés
          </Link>
        </div>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
          <div>
            <ul className="border-t border-border" aria-busy={loading}>
              {loading && (
                <li aria-hidden="true" className="flex gap-4 py-5">
                  <div className="skeleton size-28" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-1/3" />
                    <div className="skeleton h-4 w-1/2" />
                  </div>
                </li>
              )}
              {lines.map((l) => (
                <CartLineItem key={`${l.slug}:${l.variantId}`} line={l} large />
              ))}
            </ul>
            <div className="mt-6 max-w-xl">
              <CartNote />
            </div>
          </div>

          <aside
            aria-label="Total du panier"
            className="h-fit space-y-4 rounded-[6px] border border-border bg-bg-alt p-6 text-[15px] lg:sticky lg:top-28"
          >
            <p className="flex justify-between">
              <span>Sous-total</span>
              <span>{formatPrice(subtotal)}</span>
            </p>
            <p className="flex justify-between">
              <span>Livraison assurée</span>
              <span>{formatPrice(settings.shippingCents)}</span>
            </p>
            <p className="flex justify-between border-t border-border pt-4 text-lg font-semibold">
              <span>Total TTC</span>
              <span>{formatPrice(total)}</span>
            </p>
            <p className="text-[13px] text-text-muted">
              Expédition sous {shippingDelay} après réception du paiement.
            </p>
            <PaymentMethodsNote settings={settings} />
            <Link
              href="/commande"
              className="flex h-12 w-full items-center justify-center rounded-[6px] bg-btn-bg px-6 text-[13px] font-semibold uppercase tracking-[0.1em] text-btn-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            >
              Passer la commande · {formatPrice(total)}
            </Link>
            <p className="text-center">
              <Link
                href="/collections/nouveautes"
                className="text-[13px] underline underline-offset-4 hover:text-text-muted"
              >
                Continuer mes achats
              </Link>
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
