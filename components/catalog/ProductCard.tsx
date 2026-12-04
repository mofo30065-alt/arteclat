import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Price } from "@/components/ui/Price";

export type ProductCardData = {
  href: string;
  title: string;
  artist: string;
  typeLabel: string;
  dimensions?: string; // « 60 × 60 cm »
  priceCents: number;
  compareAtCents?: number | null;
  status: "available" | "reserved" | "sold";
  image?: { src: string; width: number; height: number; alt: string };
  image2?: { src: string; alt: string };
};

/**
 * Carte œuvre (spec 9.4) : zone image de hauteur fixe, image à ses proportions réelles,
 * alignée en bas et centrée ; zoom + fondu vers la 2e photo au survol (6.7) ; badge d'état.
 * Toute la carte est un lien ; le bouton favori (phase 4) sera un bouton séparé.
 */
export function ProductCard({ data }: { data: ProductCardData }) {
  const { image, image2 } = data;

  return (
    <article className="group relative">
      <Link
        href={data.href}
        className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text"
      >
        <div className="relative flex aspect-[4/5] items-end justify-center overflow-hidden">
          {image ? (
            <div
              className="relative max-h-full w-full transition-transform duration-600 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
              style={{ aspectRatio: `${image.width} / ${image.height}` }}
            >
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
                className="object-contain object-bottom"
              />
              {image2 && (
                <Image
                  src={image2.src}
                  alt={image2.alt}
                  fill
                  sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
                  className="object-contain object-bottom opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
              )}
            </div>
          ) : (
            <div className="h-full w-full bg-border/50" aria-hidden="true" />
          )}
          {data.status !== "available" && (
            <span className="absolute left-2 top-2">
              <Badge>{data.status === "sold" ? "Vendu" : "Réservée"}</Badge>
            </span>
          )}
        </div>

        <div className="mt-4 text-center">
          <h3 className="text-[12px] uppercase tracking-[0.06em] text-text-muted">{data.title}</h3>
          <p className="text-[14px] font-bold uppercase tracking-[0.04em]">{data.artist}</p>
          <p className="text-[13px]">
            {data.typeLabel}
            {data.dimensions ? ` – ${data.dimensions}` : ""}
          </p>
          <p className="text-[14px]">
            <Price cents={data.priceCents} compareAtCents={data.compareAtCents} />
          </p>
        </div>
      </Link>
    </article>
  );
}
