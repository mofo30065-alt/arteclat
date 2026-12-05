import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { collectionItems } from "@/lib/catalog/collection";
import { getCatalog, getCatalogueSlugs, getCategories } from "@/lib/catalog/data";
import { getPages, pageHref } from "@/lib/content/data";
import { publicEnv } from "@/lib/env";
import { buildSitemap } from "@/lib/seo/sitemap";

/** sitemap.xml (20.1), régénéré toutes les heures et à chaque modification du catalogue. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  cacheTag("artworks", "categories", "pages");

  const [catalog, categories, catalogueSlugs, pages] = await Promise.all([
    getCatalog(),
    getCategories(),
    getCatalogueSlugs(),
    getPages(),
  ]);
  return buildSitemap({
    siteUrl: publicEnv.siteUrl,
    artworks: catalog,
    collections: categories
      .filter((c) => collectionItems(c, catalog, catalogueSlugs).some((i) => i.status !== "sold"))
      .map((c) => c.slug),
    pages: pages.map((p) => ({ href: pageHref(p), updatedAt: p.updatedAt })),
  });
}
