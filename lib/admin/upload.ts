"use client";

import { slugify } from "@/lib/import/fiche";
import { createClient } from "@/lib/supabase/client";

/**
 * Envoi d'une image depuis le navigateur de l'admin vers Supabase Storage (buckets publics
 * `site` et `artworks`, écriture réservée à l'admin par la politique de stockage).
 * L'image est réduite à 2 400 px de côté au plus (JPEG, qualité 0,86) avant l'envoi : les
 * photos de téléphone (10 Mo et plus) restent légères sur le site.
 */
export type Uploaded = { path: string; width: number; height: number };

const MAX_SIDE = 2400;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export async function uploadImage(
  file: File,
  bucket: "site" | "artworks",
  folder: string,
): Promise<Uploaded> {
  if (!ACCEPTED.includes(file.type)) throw new Error("Format accepté : JPEG, PNG ou WebP.");
  if (file.size > 40 * 1024 * 1024) throw new Error("Image trop lourde (40 Mo au plus).");

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Votre navigateur ne permet pas de préparer l'image.");
  ctx.fillStyle = "#ffffff"; // PNG transparent → fond blanc en JPEG
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.86),
  );
  if (!blob) throw new Error("Préparation de l'image impossible.");

  const base = slugify(file.name.replace(/\.[^.]+$/, "")).slice(0, 60) || "image";
  const name = `${base}-${Date.now().toString(36)}.jpg`;
  const objectPath = `${folder.replace(/^\/+|\/+$/g, "")}/${name}`;
  const { error } = await createClient()
    .storage.from(bucket)
    .upload(objectPath, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(`Envoi impossible : ${error.message}`);
  // `site` : chemin préfixé par le bucket (D21) ; `artworks` : relatif au bucket.
  return { path: bucket === "site" ? `site/${objectPath}` : objectPath, width, height };
}
