"use server";

import { getArtwork } from "@/lib/catalog/artwork";
import { maxQuantity } from "@/lib/catalog/artwork-content";
import { artworkImageUrl } from "@/lib/storage";

export type CartLine = {
  slug: string;
  variantId: string | null;
  qty: number;
  /** Quantité maximale (1 pour une pièce unique, stock pour une édition) ; 0 = plus disponible. */
  max: number;
  href: string;
  title: string;
  artist: string;
  variantLabel: string | null;
  unitCents: number;
  image: { src: string; width: number; height: number; alt: string } | null;
  unavailable: "reserved" | "sold" | "removed" | null;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Relit le panier côté serveur (spec 12.3) : prix, format et disponibilité à jour.
 * Une œuvre devenue réservée ou vendue est renvoyée avec `unavailable` pour l'annoncer, puis
 * retirée du panier par le navigateur. Le panier ne réserve rien : seule la commande réserve.
 */
export async function getCartLines(items: unknown): Promise<CartLine[]> {
  if (!Array.isArray(items)) return [];
  const wanted = items.slice(0, 30).flatMap((x) => {
    const i = x as { slug?: unknown; variantId?: unknown; qty?: unknown };
    if (typeof i.slug !== "string" || !SLUG.test(i.slug) || i.slug.length > 160) return [];
    const variantId = typeof i.variantId === "string" ? i.variantId : null;
    const qty = Number.isInteger(i.qty) ? Math.max(1, Math.min(10, i.qty as number)) : 1;
    return [{ slug: i.slug, variantId, qty }];
  });

  return Promise.all(
    wanted.map(async ({ slug, variantId, qty }): Promise<CartLine> => {
      const a = await getArtwork(slug);
      const base = {
        slug,
        variantId,
        qty,
        href: `/oeuvres/${slug}`,
        variantLabel: null,
        image: null,
      };
      if (!a) {
        return { ...base, max: 0, title: slug, artist: "", unitCents: 0, unavailable: "removed" };
      }
      const variant = a.variants.find((v) => v.id === variantId) ?? null;
      // Format retiré ou absent alors que l'œuvre se vend par format : ligne à retirer.
      const formatMissing = a.variants.length > 0 && !variant;
      const max = formatMissing ? 0 : maxQuantity(a);
      const first = a.images[0];
      return {
        ...base,
        qty: Math.min(qty, Math.max(1, max)),
        max,
        title: a.title,
        artist: a.artist.name,
        variantLabel: variant?.label ?? null,
        unitCents: variant?.priceCents ?? a.priceCents,
        image: first
          ? {
              src: artworkImageUrl(first.path),
              width: first.width,
              height: first.height,
              alt: first.alt,
            }
          : null,
        unavailable:
          a.status === "sold"
            ? "sold"
            : max === 0
              ? formatMissing
                ? "removed"
                : "reserved"
              : null,
      };
    }),
  );
}
