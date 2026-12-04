"use client";

import { useEffect, useRef, useState } from "react";
import { getCartLines, type CartLine } from "./actions";
import { removeFromCart, setCartQty, useCart, type CartItem } from "./store";

export const UNAVAILABLE: Record<NonNullable<CartLine["unavailable"]>, string> = {
  reserved:
    "Cette œuvre vient d'être réservée par un autre collectionneur. Elle a été retirée de votre panier.",
  sold: "Cette œuvre vient d'être vendue. Elle a été retirée de votre panier.",
  removed: "Cette œuvre n'est plus proposée à la vente. Elle a été retirée de votre panier.",
};

/**
 * Lignes du panier relues côté serveur (spec 12.3) quand `active` est vrai et à chaque
 * changement : prix à jour ; une œuvre devenue réservée ou vendue est annoncée puis retirée ;
 * une quantité est ramenée au stock disponible. Partagé par le tiroir, `/panier` et `/commande`.
 */
export function useCartLines(active: boolean) {
  const items = useCart();
  const key = JSON.stringify(items);
  const [result, setResult] = useState<{ key: string; lines: CartLine[] } | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const request = useRef(0);

  useEffect(() => {
    if (!active) return;
    const id = ++request.current;
    const stored = JSON.parse(key) as CartItem[];
    getCartLines(stored).then(
      (lines) => {
        if (id !== request.current) return;
        const gone = lines.filter((l) => l.unavailable);
        if (gone.length) {
          setNotices((n) => [...n, ...gone.map((l) => `${l.title} : ${UNAVAILABLE[l.unavailable!]}`)]);
          gone.forEach((l) => removeFromCart(l));
        }
        lines
          .filter((l) => !l.unavailable)
          .forEach((l) => {
            const s = stored.find((i) => i.slug === l.slug && i.variantId === l.variantId);
            if (s && s.qty !== l.qty) setCartQty(l, l.qty);
          });
        setResult({ key, lines: lines.filter((l) => !l.unavailable) });
      },
      () => id === request.current && setResult({ key, lines: [] }),
    );
  }, [active, key]);

  const lines = (result?.lines ?? []).filter((l) =>
    items.some((i) => i.slug === l.slug && i.variantId === l.variantId),
  );
  return {
    items,
    lines,
    /** Lignes pas encore relues par le serveur. */
    loading: items.length > 0 && result?.key !== key && lines.length === 0,
    /** Le panier relu correspond exactement au panier stocké. */
    fresh: result?.key === key,
    notices,
    addNotice: (n: string) => setNotices((list) => [...list, n]),
    clearNotices: () => setNotices([]),
    subtotal: lines.reduce((s, l) => s + l.unitCents * l.qty, 0),
  };
}
