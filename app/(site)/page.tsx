import type { Metadata } from "next";
import { ArgumentsScroll } from "@/components/home/ArgumentsScroll";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import {
  AboutSection,
  ArtworksSection,
  FaqSection,
  HowToBuySection,
  SeoTextSection,
  VisualSection,
  type TileLayout,
} from "@/components/home/HomeBlocks";
import { jsonLdString } from "@/lib/catalog/artwork-content";
import { toCardData } from "@/lib/catalog/card";
import type { CatalogItem } from "@/lib/catalog/collection";
import { getCatalog, getCatalogueSlugs } from "@/lib/catalog/data";
import { artistSelection, newestAvailable } from "@/lib/home/artworks";
import { getHomeRows } from "@/lib/home/data";
import { homeVars, parseSections, type HomeSection, type Visual } from "@/lib/home/sections";
import { publicEnv } from "@/lib/env";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { getPublicSettings } from "@/lib/site/data";
import { storageUrl } from "@/lib/storage";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/** Proportions et colonnes des rangées de visuels (5.3 et captures 03, 05, 07). */
const LAYOUTS: Record<
  "selections" | "universes" | "editions" | "sculptures" | "papers",
  TileLayout
> = {
  selections: { cols: 3, aspect: "5 / 4", mobile: "80%", sizes: "(min-width: 768px) 33vw, 80vw" },
  universes: { cols: 3, aspect: "8 / 7", mobile: "stack", sizes: "(min-width: 768px) 33vw, 100vw" },
  editions: { cols: 5, aspect: "4 / 7", mobile: "46%", sizes: "(min-width: 768px) 20vw, 46vw" },
  sculptures: { cols: 3, aspect: "4 / 5", mobile: "72%", sizes: "(min-width: 768px) 33vw, 72vw" },
  papers: { cols: 5, aspect: "4 / 7", mobile: "46%", sizes: "(min-width: 768px) 20vw, 46vw" },
};

/** URL d'une image saisie dans l'admin ; `null` si le chemin n'est pas celui d'un bucket public. */
function imageUrl(path: string | null): string | null {
  if (!path) return null;
  try {
    return storageUrl(path);
  } catch {
    return null;
  }
}

const withSrc = (items: Visual[]) =>
  items.flatMap((i) => {
    const src = imageUrl(i.image);
    return src ? [{ ...i, src }] : [];
  });

/**
 * Accueil (spec 8) : chaque section vient de `home_sections` (ordre, activation, contenus),
 * éditable dans l'admin. Une section désactivée ou vide n'est pas affichée.
 */
export default async function Home() {
  const [rows, settings, catalog, catalogueSlugs] = await Promise.all([
    getHomeRows(),
    getPublicSettings(),
    getCatalog(),
    getCatalogueSlugs(),
  ]);
  const sections = parseSections(rows, homeVars(settings.shop));
  const catalogueIds = new Map([...catalogueSlugs].map(([id, slug]) => [slug, id]));

  return (
    <>
      {[organizationJsonLd(settings, publicEnv.siteUrl), websiteJsonLd(publicEnv.siteUrl)].map(
        (data, i) => (
          <script
            key={i}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLdString(data) }}
          />
        ),
      )}
      <h1 className="sr-only">Art Éclat, galerie d&apos;art contemporain en ligne</h1>
      {sections.map((s) => (
        <Section key={s.id} section={s} catalog={catalog} catalogueIds={catalogueIds} />
      ))}
    </>
  );
}

function Section({
  section: s,
  catalog,
  catalogueIds,
}: {
  section: HomeSection;
  catalog: CatalogItem[];
  catalogueIds: Map<string, string>;
}) {
  switch (s.type) {
    case "hero":
      return (
        <HeroCarousel
          slides={s.slides.flatMap((slide) => {
            const src = imageUrl(slide.image);
            return src ? [{ ...slide, src, srcMobile: imageUrl(slide.imageMobile) }] : [];
          })}
        />
      );
    case "selections":
    case "universes":
    case "editions":
    case "sculptures":
    case "papers":
      return (
        <VisualSection
          id={s.id}
          tone={
            s.type === "selections"
              ? "dark"
              : s.type === "editions" || s.type === "papers"
                ? "white"
                : "default"
          }
          eyebrow={s.eyebrow}
          title={s.title}
          subtitle={s.subtitle}
          // « Découvrez nos éditions » est un lien vers la collection (capture 07).
          subtitleHref={s.href}
          items={withSrc(s.items)}
          layout={LAYOUTS[s.type]}
          ctaLabel={s.ctaLabel}
          href={s.ctaLabel ? s.href : null}
        />
      );
    case "new_arrivals":
      return (
        <ArtworksSection
          id={s.id}
          eyebrow={s.eyebrow}
          title={s.title}
          cards={newestAvailable(catalog, s.limit).map(toCardData)}
          layout="carousel"
          ctaLabel={s.ctaLabel}
          href={s.href}
        />
      );
    case "featured_artist":
    case "iconic_artist":
      return (
        <ArtworksSection
          id={s.id}
          eyebrow={s.eyebrow}
          title={s.title}
          cards={artistSelection(
            catalog,
            s.artistSlug,
            s.limit,
            s.catalogue ? catalogueIds.get(s.catalogue) : null,
          ).map(toCardData)}
          layout={s.type === "featured_artist" ? "carousel" : "grid"}
          ctaLabel={s.ctaLabel}
          href={s.href}
        />
      );
    case "arguments":
      return (
        <ArgumentsScroll
          background={imageUrl(s.background)}
          blocks={s.blocks.map((b) => ({ ...b, image: imageUrl(b.image) }))}
        />
      );
    case "about":
      return (
        <AboutSection
          id={s.id}
          title={s.title}
          image={imageUrl(s.image)}
          paragraphs={s.paragraphs}
          ctaLabel={s.ctaLabel}
          href={s.href}
        />
      );
    case "how_to_buy":
      return (
        <HowToBuySection
          id={s.id}
          title={s.title}
          steps={s.steps}
          ctaLabel={s.ctaLabel}
          href={s.href}
        />
      );
    case "faq":
      return <FaqSection id={s.id} title={s.title} items={s.items} />;
    case "seo_text":
      return <SeoTextSection id={s.id} title={s.title} items={s.items} />;
  }
}
