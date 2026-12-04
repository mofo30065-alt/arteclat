import { publicEnv } from "@/lib/env";

/**
 * URL publique d'une image stockée dans Supabase Storage.
 * `path` est préfixé par son bucket (« site/accueil/… », « artworks/<slug>/photo-1.jpg »), D21.
 * Les buckets `site` et `artworks` sont publics ; `documents` ne l'est pas et n'est jamais servi ici.
 */
export function storageUrl(path: string): string {
  const clean = path.replace(/^\/+/, "");
  const [bucket] = clean.split("/");
  if (bucket !== "site" && bucket !== "artworks") {
    throw new Error(`Bucket non public ou chemin non préfixé : ${path}`);
  }
  const encoded = clean.split("/").map(encodeURIComponent).join("/");
  return `${publicEnv.supabaseUrl}/storage/v1/object/public/${encoded}`;
}

/** Image d'œuvre : `artwork_images.path` est relatif au bucket `artworks`. */
export function artworkImageUrl(path: string): string {
  return storageUrl(`artworks/${path}`);
}
