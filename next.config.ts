import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  cacheComponents: true,
  images: {
    // Images publiques de Supabase Storage (buckets « site » et « artworks » uniquement).
    remotePatterns: supabaseUrl
      ? [
          new URL(`${supabaseUrl}/storage/v1/object/public/site/**`),
          new URL(`${supabaseUrl}/storage/v1/object/public/artworks/**`),
        ]
      : [],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
