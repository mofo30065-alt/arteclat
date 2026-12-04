import { createClient } from "@/lib/supabase/client";

export type SearchArtwork = {
  slug: string;
  title: string;
  artist_name: string;
  artist_slug: string;
  type_label: string | null;
  width_cm: number | null;
  height_cm: number | null;
  price_cents: number;
  status: "available" | "reserved" | "sold";
  image_path: string | null;
  image_width: number | null;
  image_height: number | null;
  image_alt: string | null;
};

export type SearchResults = {
  artworks: SearchArtwork[];
  artists: { slug: string; name: string }[];
  error?: boolean;
};

/** Recherche plein texte côté navigateur (fonction SQL `search_catalog`, lecture publique). */
export async function searchCatalog(q: string, max = 6): Promise<SearchResults> {
  const { data, error } = await createClient().rpc("search_catalog", { q, max_artworks: max });
  if (error) throw new Error(error.message);
  return data as unknown as SearchResults;
}
