import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AnalyticsEvent } from "@/components/analytics/AnalyticsEvent";
import { ProductCard } from "@/components/catalog/ProductCard";
import { RecentlyViewed } from "@/components/catalog/RecentlyViewed";
import { ActiveFilters } from "@/components/catalog/collection/ActiveFilters";
import { CollectionIntro } from "@/components/catalog/collection/CollectionIntro";
import { CollectionShell } from "@/components/catalog/collection/CollectionShell";
import { Pagination } from "@/components/catalog/collection/Pagination";
import { Reveal } from "@/components/motion/Reveal";
import { jsonLdString } from "@/lib/catalog/artwork-content";
import { toCardData } from "@/lib/catalog/card";
import {
  collectionItems,
  collectionTitle,
  type CollectionCategory,
} from "@/lib/catalog/collection";
import { getCatalog, getCatalogueSlugs, getCategories, getCategory } from "@/lib/catalog/data";
import {
  DEFAULT_FILTERS,
  applyFilters,
  isRefined,
  packRows,
  paginate,
  parseQuery,
  priceBounds,
  serializeQuery,
  sortRows,
} from "@/lib/catalog/filters";
import { htmlToText } from "@/lib/content/tokens";
import { publicEnv } from "@/lib/env";
import { breadcrumbJsonLd, personJsonLd } from "@/lib/seo/jsonld";
import { storageUrl } from "@/lib/storage";

const ALL = "toutes-les-oeuvres";

export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) return {};
  const query = parseQuery(await searchParams);
  const title = collectionTitle(category);
  const refined = isRefined(query);
  return {
    title,
    description:
      category.subheading ||
      `${title} : œuvres originales et éditions limitées d'artistes contemporains, avec certificat d'authenticité. Livraison assurée.`,
    alternates: {
      canonical: `/collections/${slug}${!refined && query.page > 1 ? `?page=${query.page}` : ""}`,
    },
    // Combinaisons de filtres et tris : pas d'indexation (9.2).
    robots: refined ? { index: false, follow: true } : undefined,
  };
}

type Params = PageProps<"/collections/[slug]">["params"];
type SearchParams = PageProps<"/collections/[slug]">["searchParams"];

/** Collection demandée, ou page 404. */
async function loadCategory(params: Params): Promise<CollectionCategory> {
  const category = await getCategory((await params).slug);
  if (!category) notFound();
  return category;
}

/**
 * Page collection (spec 9.2 à 9.4). L'URL (`params`, `searchParams`) n'est lue que dans des
 * zones `<Suspense>` : le cadre de la page est un préchargement commun à tous les liens de
 * collection, et la navigation reste instantanée (le contenu arrive ensuite en flux).
 */
export default function CollectionPage({ params, searchParams }: PageProps<"/collections/[slug]">) {
  return (
    <div className="flex flex-col">
      <Suspense fallback={<HeaderSkeleton />}>
        <CollectionHeader params={params} />
      </Suspense>
      <Suspense fallback={<ResultsSkeleton />}>
        <CollectionResults params={params} searchParams={searchParams} />
      </Suspense>
      <RecentlyViewed />
    </div>
  );
}

async function CollectionHeader({ params }: { params: Params }) {
  const category = await loadCategory(params);
  const title = collectionTitle(category);
  const href = `/collections/${category.slug}`;
  const structured: unknown[] = [
    breadcrumbJsonLd(publicEnv.siteUrl, [
      { name: "Accueil", href: "/" },
      ...(category.slug === ALL
        ? [{ name: "Œuvres" }]
        : [{ name: "Œuvres", href: `/collections/${ALL}` }, { name: title }]),
    ]),
  ];
  if (category.kind === "artiste") {
    structured.push(
      personJsonLd(publicEnv.siteUrl, {
        name: category.name,
        href,
        image: category.imagePath ? storageUrl(category.imagePath) : null,
        description: category.introHtml ? htmlToText(category.introHtml).slice(0, 500) : null,
      }),
    );
  }
  return (
    <header className="px-4 pb-10 pt-6 sm:px-8 xl:px-12">
      {structured.map((data, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(data) }}
        />
      ))}
      <nav aria-label="Fil d'Ariane" className="mx-auto max-w-[1600px]">
        <ol className="flex flex-wrap gap-x-2 text-[11px] uppercase tracking-[0.08em] text-text-muted">
          <li>
            <Link href="/" className="hover:text-text hover:underline">
              Accueil
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          {category.slug === ALL ? (
            <li aria-current="page">Œuvres</li>
          ) : (
            <>
              <li>
                <Link href={`/collections/${ALL}`} className="hover:text-text hover:underline">
                  Œuvres
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{title}</li>
            </>
          )}
        </ol>
      </nav>
      <div className="mt-6 text-center">
        {category.eyebrow && (
          <p className="mb-2 text-[12px] uppercase tracking-[0.12em] text-text-muted">
            {category.eyebrow}
          </p>
        )}
        <h1 className="font-heading text-[22px] uppercase tracking-[0.06em] md:text-[26px]">
          {title}
        </h1>
        {category.subheading && (
          <h2 className="mx-auto mt-3 max-w-5xl font-heading text-[16px] uppercase tracking-[0.04em]">
            {category.subheading}
          </h2>
        )}
      </div>
      {category.introHtml && <CollectionIntro html={category.introHtml} />}
    </header>
  );
}

async function CollectionResults({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const category = await loadCategory(params);
  const pathname = `/collections/${category.slug}`;
  const parsed = parseQuery(await searchParams);
  const [catalog, categories, catalogueSlugs] = await Promise.all([
    getCatalog(),
    getCategories(),
    getCatalogueSlugs(),
  ]);

  const members = collectionItems(category, catalog, catalogueSlugs);
  const filtered = sortRows(applyFilters(members, parsed.filters), parsed.sort);
  const { items, page, pageCount } = paginate(filtered, parsed.page);
  const query = { ...parsed, page };

  // Options des facettes « Artiste » et « Style », limitées aux œuvres de la collection.
  const artistNames = new Map(members.map((m) => [m.artist, m.artistName]));
  const artists = [...artistNames]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "fr"));
  const present = new Set(members.flatMap((m) => m.styles));
  const styles = categories
    .filter((c) => c.kind === "theme" && present.has(c.slug))
    .map((c) => ({ value: c.slug, label: c.name }));

  const soldHidden = parsed.filters.inStock && members.some((m) => m.sold);

  return (
    <CollectionShell
      query={query}
      total={filtered.length}
      packed={packRows(members)}
      artists={artists}
      styles={styles}
      bounds={priceBounds(members)}
    >
      <ActiveFilters
        pathname={pathname}
        query={query}
        labels={{
          artists: artistNames,
          styles: new Map(styles.map((s) => [s.value, s.label])),
        }}
      />
      <AnalyticsEvent
        name="view_item_list"
        params={{
          item_list_id: category.slug,
          item_list_name: collectionTitle(category),
          items: items.slice(0, 20).map((i, n) => ({
            item_id: i.slug,
            item_name: i.title,
            item_brand: i.artistName,
            price: i.priceCents / 100,
            index: n,
          })),
        }}
      />
      <div className="mx-auto w-full max-w-[1600px] px-4 pb-20 pt-10 sm:px-8 xl:px-12">
        {items.length ? (
          <ul className="collection-grid gap-x-4 gap-y-12 md:gap-x-8 xl:gap-x-10">
            {items.map((item, i) => (
              <Reveal as="li" key={item.slug} index={i % 8}>
                <ProductCard data={toCardData(item)} eager={page === 1 && i < 4} />
              </Reveal>
            ))}
          </ul>
        ) : (
          <div className="py-16 text-center">
            <p className="text-[16px]">Aucune œuvre ne correspond à ces filtres.</p>
            <p className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[14px]">
              {soldHidden && (
                <Link
                  href={`${pathname}${serializeQuery({ ...query, filters: { ...query.filters, inStock: false }, page: 1 })}`}
                  scroll={false}
                  className="underline underline-offset-4"
                >
                  Afficher aussi les œuvres vendues
                </Link>
              )}
              <Link
                href={`${pathname}${serializeQuery({ ...query, filters: DEFAULT_FILTERS, page: 1 })}`}
                scroll={false}
                className="underline underline-offset-4"
              >
                Effacer les filtres
              </Link>
            </p>
          </div>
        )}
        <Pagination pathname={pathname} query={query} pageCount={pageCount} />
      </div>
    </CollectionShell>
  );
}

function HeaderSkeleton() {
  return (
    <div aria-hidden="true" className="px-4 pb-10 pt-6 sm:px-8 xl:px-12">
      <div className="mx-auto max-w-[1600px]">
        <div className="skeleton h-3 w-56" />
      </div>
      <div className="skeleton mx-auto mt-8 h-7 w-72 max-w-full" />
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="h-12 border-y border-border" />
      <div className="mx-auto w-full max-w-[1600px] px-4 pt-10 sm:px-8 xl:px-12">
        <ul className="collection-grid gap-x-4 gap-y-12 md:gap-x-8 xl:gap-x-10">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i}>
              <div className="skeleton aspect-[4/5]" />
              <div className="skeleton mx-auto mt-4 h-4 w-2/3" />
              <div className="skeleton mx-auto mt-2 h-4 w-1/2" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
