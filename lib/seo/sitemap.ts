/**
 * Contenu du plan du site (20.1) : œuvres disponibles et réservées, collections non vides,
 * artistes, pages. Module pur (testé) : les données sont lues par `app/sitemap.ts`.
 */
export type SitemapEntry = {
  url: string;
  lastModified?: Date;
  changeFrequency?: "daily" | "weekly" | "monthly" | "yearly";
  priority?: number;
};

export type SitemapInput = {
  siteUrl: string;
  artworks: { slug: string; status: "available" | "reserved" | "sold"; publishedAt: number }[];
  /** Collections avec au moins une œuvre visible. */
  collections: string[];
  pages: { href: string; updatedAt: string }[];
};

export function buildSitemap(input: SitemapInput): SitemapEntry[] {
  const base = input.siteUrl.replace(/\/$/, "");
  const fixed: SitemapEntry[] = [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/artistes`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/faq`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/contact`, changeFrequency: "yearly", priority: 0.4 },
  ];
  const collections = [...new Set(input.collections)].map((slug) => ({
    url: `${base}/collections/${slug}`,
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));
  // Œuvres vendues : la page reste en ligne (SoldOut) mais sort du plan du site.
  const artworks = input.artworks
    .filter((a) => a.status !== "sold")
    .map((a) => ({
      url: `${base}/oeuvres/${a.slug}`,
      lastModified: Number.isFinite(a.publishedAt) ? new Date(a.publishedAt) : undefined,
      changeFrequency: "weekly" as const,
      priority: a.status === "available" ? 0.7 : 0.5,
    }));
  const pages = input.pages.map((p) => ({
    url: `${base}${p.href}`,
    lastModified: new Date(p.updatedAt),
    changeFrequency: "monthly" as const,
    priority: p.href.startsWith("/legal/") ? 0.2 : 0.5,
  }));
  return [...fixed, ...collections, ...artworks, ...pages];
}

/** Chemins jamais indexés (20.1) : panier, commande, compte, admin, recherche, liens d'e-mail. */
export const NOINDEX_PATHS = [
  "/admin",
  "/api/",
  "/auth/",
  "/compte",
  "/connexion",
  "/commande",
  "/panier",
  "/favoris",
  "/recherche",
  "/styleguide",
  "/newsletter/",
  "/artistes-suivis/",
];
