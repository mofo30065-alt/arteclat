import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { Reveal } from "@/components/motion/Reveal";
import type { SearchResults } from "@/lib/search";
import { artworkImageUrl } from "@/lib/storage";
import { createPublicClient } from "@/lib/supabase/public";

export const metadata: Metadata = {
  title: "Recherche",
  robots: { index: false, follow: true },
};

async function search(q: string): Promise<SearchResults> {
  "use cache";
  cacheTag("artworks");
  cacheLife("minutes");
  const { data, error } = await createPublicClient().rpc("search_catalog", {
    q,
    max_artworks: 48,
  });
  if (error) return { artworks: [], artists: [], error: true };
  return data as unknown as SearchResults;
}

/** Page « Voir tous les résultats » de la recherche (spec 7.5). */
export default function SearchPage({ searchParams }: PageProps<"/recherche">) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-8">
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/recherche">, "searchParams">) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 100) ?? "";

  if (q.length < 2) {
    return (
      <h1 className="font-heading text-2xl uppercase tracking-[0.06em]">
        Recherche : tapez au moins 2 caractères
      </h1>
    );
  }

  const results = await search(q);
  const count = results.artworks.length;

  return (
    <>
      <h1 className="font-heading text-2xl uppercase tracking-[0.06em] md:text-[30px]">
        Résultats pour « {q} »
      </h1>
      <p className="mt-2 text-text-muted" role="status">
        {results.error
          ? "La recherche est momentanément indisponible. Réessayez dans un instant."
          : count === 0
            ? "Aucune œuvre ne correspond. Essayez un autre mot : un artiste, une technique, une couleur…"
            : `${count === 48 ? "Plus de 48" : count} œuvre${count > 1 ? "s" : ""} trouvée${count > 1 ? "s" : ""}.`}
      </p>

      {results.artists.length > 0 && (
        <p className="mt-6 text-[14px]">
          Artistes :{" "}
          {results.artists.map((a, i) => (
            <span key={a.slug}>
              {i > 0 && " · "}
              <Link
                href={`/artistes/${a.slug}`}
                className="font-semibold underline underline-offset-4"
              >
                {a.name}
              </Link>
            </span>
          ))}
        </p>
      )}

      {count > 0 && (
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-8 xl:grid-cols-4">
          {results.artworks.map((a, i) => (
            <Reveal as="li" key={a.slug} index={i % 8}>
              <ProductCard
                data={{
                  slug: a.slug,
                  href: `/oeuvres/${a.slug}`,
                  title: a.title,
                  artist: a.artist_name,
                  typeLabel: a.type_label ?? "",
                  dimensions:
                    a.width_cm && a.height_cm
                      ? `${formatCm(a.width_cm)} × ${formatCm(a.height_cm)} cm`
                      : undefined,
                  priceCents: a.price_cents,
                  status: a.status,
                  image:
                    a.image_path && a.image_width && a.image_height
                      ? {
                          src: artworkImageUrl(a.image_path),
                          width: a.image_width,
                          height: a.image_height,
                          alt: a.image_alt ?? a.title,
                        }
                      : undefined,
                }}
              />
            </Reveal>
          ))}
        </ul>
      )}
    </>
  );
}

function formatCm(n: number) {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n);
}

function ResultsSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="skeleton h-9 w-80 max-w-full" />
      <ul className="mt-14 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-8 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i}>
            <div className="skeleton aspect-[4/5]" />
            <div className="skeleton mx-auto mt-4 h-4 w-2/3" />
            <div className="skeleton mx-auto mt-2 h-4 w-1/2" />
          </li>
        ))}
      </ul>
    </div>
  );
}
