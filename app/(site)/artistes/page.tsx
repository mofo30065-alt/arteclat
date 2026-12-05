import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { getArtistCards } from "@/lib/catalog/artists";
import { storageUrl } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Nos artistes",
  description:
    "Les artistes d'Art Éclat : peintres, photographes, sculpteurs et éditions d'art. Découvrez leurs œuvres originales et leurs éditions limitées.",
  alternates: { canonical: "/artistes" },
};

const DISCIPLINES = [
  {
    label: "Artistes peintres",
    href: "/collections/tableaux-contemporains",
    image: "site/page-artistes/01-artistes-peintres-contemporains.jpg",
  },
  {
    label: "Artistes photographes",
    href: "/collections/photo",
    image: "site/page-artistes/02-artistes-photographes-contemporains.jpg",
  },
  {
    label: "Sculptures et supports originaux",
    href: "/collections/sculpture",
    image: "site/page-artistes/03-sculptures-et-supports-originaux.jpg",
  },
  {
    label: "Éditions d'art",
    href: "/collections/editions-art",
    image: "site/page-artistes/04-editions-d-art.jpg",
  },
];

/** Nos artistes (11.1) : disciplines, tri « Ordre défini / A → Z », grille des artistes. */
export default function ArtistsPage(props: PageProps<"/artistes">) {
  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 pb-20 pt-6 sm:px-8 xl:px-12">
      <nav aria-label="Fil d'Ariane">
        <ol className="flex flex-wrap gap-x-2 text-[11px] uppercase tracking-[0.08em] text-text-muted">
          <li>
            <Link href="/" className="hover:text-text hover:underline">
              Accueil
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">Artistes</li>
        </ol>
      </nav>
      <header className="mx-auto mt-8 max-w-3xl text-center">
        <h1 className="font-heading text-[26px] uppercase tracking-[0.06em] md:text-[34px]">
          Liste de nos artistes
        </h1>
        <p className="mt-4 text-[16px] text-text-muted">
          Artistes reconnus et talents à découvrir : peinture, street art, pop art, photographie,
          dessin et sculpture. Chacun nous confie ses œuvres originales et ses éditions limitées.
        </p>
      </header>

      <ul className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {DISCIPLINES.map((d, i) => (
          <Reveal as="li" key={d.href} index={i}>
            <Link href={d.href} className="group block">
              <span className="relative block aspect-[4/3] overflow-hidden rounded-[6px] bg-bg-alt">
                <Image
                  src={storageUrl(d.image)}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              </span>
              <span className="mt-3 flex items-center justify-between gap-2 text-[13px] uppercase tracking-[0.08em]">
                {d.label}
                <span aria-hidden="true">→</span>
              </span>
            </Link>
          </Reveal>
        ))}
      </ul>

      <Suspense fallback={<div className="skeleton mt-16 h-[600px] w-full" />}>
        <ArtistGrid {...props} />
      </Suspense>
    </div>
  );
}

async function ArtistGrid({ searchParams }: PageProps<"/artistes">) {
  const az = (await searchParams).tri === "az";
  const artists = await getArtistCards();
  const sorted = az
    ? [...artists].sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }))
    : artists;
  const sortLink = (active: boolean) =>
    `inline-flex h-10 items-center rounded-full border px-4 text-[13px] ${
      active ? "border-text bg-text text-bg" : "border-border hover:border-text"
    }`;

  return (
    <section aria-labelledby="titre-artistes" className="mt-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="titre-artistes" className="font-heading text-[18px] uppercase tracking-[0.06em]">
          {artists.length} artistes
        </h2>
        <nav aria-label="Trier les artistes" className="flex gap-2">
          <Link href="/artistes" className={sortLink(!az)} aria-current={!az ? "true" : undefined}>
            Ordre défini
          </Link>
          <Link
            href="/artistes?tri=az"
            className={sortLink(az)}
            aria-current={az ? "true" : undefined}
            rel="nofollow"
          >
            A → Z
          </Link>
        </nav>
      </div>
      <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
        {sorted.map((a) => (
          <li key={a.slug}>
            <Link href={a.href} className="group block">
              <span className="relative block aspect-square overflow-hidden rounded-[6px] bg-bg-alt">
                {a.imagePath && (
                  <Image
                    src={storageUrl(a.imagePath)}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                  />
                )}
              </span>
              <span className="mt-3 block text-[14px] font-semibold group-hover:underline">
                {a.name}
              </span>
              <span className="block text-[13px] text-text-muted">
                {a.available === 0
                  ? "Aucune œuvre disponible"
                  : `${a.available} œuvre${a.available > 1 ? "s" : ""} disponible${a.available > 1 ? "s" : ""}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
