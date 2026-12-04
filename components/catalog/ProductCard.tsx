import Image from "next/image";
import Link from "next/link";
import { FavoriteButton } from "@/components/catalog/FavoriteButton";
import { Badge } from "@/components/ui/Badge";
import { Price } from "@/components/ui/Price";

export type ProductCardData = {
  slug: string;
  href: string;
  title: string;
  artist: string;
  typeLabel: string;
  dimensions?: string; // « 60 × 60 cm »
  priceCents: number;
  compareAtCents?: number | null;
  /** Plusieurs formats de tirage : « À partir de 60 € » (D14). */
  fromPrice?: boolean;
  status: "available" | "reserved" | "sold";
  image?: { src: string; width: number; height: number; alt: string };
  image2?: { src: string; alt: string };
};

/** Rapport largeur / hauteur de la zone image (hauteur fixe par ligne). */
const ZONE_RATIO = 4 / 5;

/**
 * Carte œuvre (spec 9.4) : zone image de hauteur fixe, image à ses proportions réelles,
 * alignée en bas et centrée ; zoom + fondu vers la 2e photo au survol (6.7) ; badge d'état ;
 * bouton favori en bas à gauche de l'image. Toute la carte est cliquable (lien étendu sur
 * la carte), le cœur est un bouton séparé posé au-dessus.
 */
export function ProductCard({
  data,
  sizes = "(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw",
  eager = false,
}: {
  data: ProductCardData;
  sizes?: string;
  /** Image au-dessus de la ligne de flottaison : chargement immédiat et prioritaire. */
  eager?: boolean;
}) {
  const { image, image2 } = data;
  const ratio = image ? image.width / image.height : 1;

  return (
    <article className="group relative">
      <div className="relative flex aspect-[4/5] items-end justify-center overflow-hidden">
        {image ? (
          <div
            className="relative"
            style={{
              width: `${Math.min(1, ratio / ZONE_RATIO) * 100}%`,
              aspectRatio: `${image.width} / ${image.height}`,
            }}
          >
            <div className="absolute inset-0 transition-transform duration-600 ease-out group-hover:scale-[1.04] motion-reduce:transition-none">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes={sizes}
                loading={eager ? "eager" : undefined}
                fetchPriority={eager ? "high" : undefined}
                className="object-contain object-bottom"
              />
              {image2 && (
                <Image
                  src={image2.src}
                  alt={image2.alt}
                  fill
                  sizes={sizes}
                  className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:transition-none"
                />
              )}
            </div>
            <div className="absolute bottom-2 left-2 z-10">
              <FavoriteButton slug={data.slug} title={data.title} />
            </div>
          </div>
        ) : (
          <div className="relative h-full w-full bg-border/50">
            <div className="absolute bottom-2 left-2 z-10">
              <FavoriteButton slug={data.slug} title={data.title} />
            </div>
          </div>
        )}
        {data.status !== "available" && (
          <span className="absolute left-2 top-2">
            <Badge>{data.status === "sold" ? "Vendu" : "Réservée"}</Badge>
          </span>
        )}
      </div>

      <div className="mt-4 text-center">
        <h3 className="text-[12px] uppercase tracking-[0.06em] text-text-muted">
          <Link
            href={data.href}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-text"
          >
            {data.title}
          </Link>
        </h3>
        <p className="text-[14px] font-bold uppercase tracking-[0.04em]">{data.artist}</p>
        <p className="text-[13px]">
          {data.typeLabel}
          {data.dimensions ? ` – ${data.dimensions}` : ""}
        </p>
        <p className="text-[14px]">
          {data.fromPrice && "À partir de "}
          <Price cents={data.priceCents} compareAtCents={data.compareAtCents} />
        </p>
      </div>
    </article>
  );
}
