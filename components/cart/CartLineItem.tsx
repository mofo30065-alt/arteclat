"use client";

import Image from "next/image";
import Link from "next/link";
import type { CartLine } from "@/lib/cart/actions";
import { removeFromCart, setCartQty } from "@/lib/cart/store";
import { formatPrice } from "@/lib/money";

/** Ligne de panier (spec 12.3) : vignette, artiste, titre, format, prix, quantité si édition, « Supprimer ». */
export function CartLineItem({
  line: l,
  onNavigate,
  large = false,
}: {
  line: CartLine;
  onNavigate?: () => void;
  large?: boolean;
}) {
  const size = large ? "size-28" : "size-20";
  return (
    <li className="flex gap-4 border-b border-border py-5">
      <div className={`relative grid ${size} shrink-0 place-items-center bg-bg`}>
        {l.image && (
          <Image
            src={l.image.src}
            alt=""
            width={l.image.width}
            height={l.image.height}
            sizes={large ? "112px" : "80px"}
            className={`${large ? "max-h-28" : "max-h-20"} w-auto object-contain`}
          />
        )}
      </div>
      <div className="min-w-0 flex-1 text-[14px]">
        <p className="font-bold uppercase tracking-[0.04em]">{l.artist}</p>
        <p>
          <Link href={l.href} onClick={onNavigate} className="hover:underline">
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
      {large && <p className="shrink-0 text-[14px]">{formatPrice(l.unitCents * l.qty)}</p>}
    </li>
  );
}
