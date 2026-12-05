import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";
import { NOINDEX_PATHS } from "@/lib/seo/sitemap";

/** robots.txt (20.1) : pages privées et techniques exclues, plan du site déclaré. */
export default function robots(): MetadataRoute.Robots {
  const base = publicEnv.siteUrl.replace(/\/$/, "");
  return {
    rules: { userAgent: "*", allow: "/", disallow: NOINDEX_PATHS },
    sitemap: `${base}/sitemap.xml`,
  };
}
