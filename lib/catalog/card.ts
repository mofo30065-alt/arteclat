import type { ProductCardData } from "@/components/catalog/ProductCard";
import { artworkImageUrl } from "@/lib/storage";
import type { CatalogItem } from "./collection";

const cm = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** « 130 × 97 cm » (espaces insécables autour du signe ×). */
export function formatDimensions(widthCm: number | null, heightCm: number | null) {
  if (!widthCm || !heightCm) return undefined;
  return `${cm.format(widthCm)} × ${cm.format(heightCm)} cm`;
}

export function toCardData(item: CatalogItem): ProductCardData {
  return {
    slug: item.slug,
    href: `/oeuvres/${item.slug}`,
    title: item.title,
    artist: item.artistName,
    typeLabel: item.typeLabel ?? "",
    dimensions: formatDimensions(item.widthCm, item.heightCm),
    priceCents: item.priceCents,
    compareAtCents: item.compareAtCents,
    fromPrice: item.hasVariants,
    status: item.status,
    image: item.image
      ? {
          src: artworkImageUrl(item.image.path),
          width: item.image.width,
          height: item.image.height,
          alt: item.image.alt,
        }
      : undefined,
    image2: item.image2 ? { src: artworkImageUrl(item.image2.path), alt: "" } : undefined,
  };
}
