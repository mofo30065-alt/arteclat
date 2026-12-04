/**
 * Compression des images avant envoi vers Supabase Storage (décision D17 : offre gratuite, 1 Go).
 * Côté le plus long ramené à 2 000 px au plus, qualité 82 : différence invisible à l'écran,
 * poids divisé par 3 à 5. Les PNG sans transparence deviennent des JPEG.
 */
import sharp, { type Sharp } from "sharp";

export const MAX_SIDE = 2000;
const QUALITY = 82;

export type ProcessedImage = {
  buffer: Buffer;
  ext: "jpg" | "png" | "webp";
  contentType: string;
  width: number;
  height: number;
};

export async function processImage(input: Buffer | string): Promise<ProcessedImage> {
  const image = sharp(input, { failOn: "none" }).rotate(); // applique l'orientation EXIF
  const meta = await image.metadata();
  const resized = image.resize({
    width: MAX_SIDE,
    height: MAX_SIDE,
    fit: "inside",
    withoutEnlargement: true,
  });

  let out: Sharp;
  let ext: ProcessedImage["ext"];
  if (meta.format === "webp") {
    out = resized.webp({ quality: QUALITY });
    ext = "webp";
  } else if (meta.format === "png" && meta.hasAlpha && (await hasTransparency(input))) {
    out = resized.png({ compressionLevel: 9, palette: false });
    ext = "png";
  } else {
    out = resized.flatten({ background: "#ffffff" }).jpeg({ quality: QUALITY, mozjpeg: true });
    ext = "jpg";
  }
  const { data, info } = await out.toBuffer({ resolveWithObject: true });
  return {
    buffer: data,
    ext,
    contentType: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
    width: info.width,
    height: info.height,
  };
}

/** Un canal alpha peut être entièrement opaque : dans ce cas le JPEG convient. */
async function hasTransparency(input: Buffer | string): Promise<boolean> {
  const stats = await sharp(input, { failOn: "none" }).stats();
  return !stats.isOpaque;
}

/** Exécute les tâches avec au plus `limit` en parallèle. */
export async function runPool<T>(items: T[], limit: number, task: (item: T) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await task(item);
    }
  });
  await Promise.all(workers);
}

/** Relance une opération jusqu'à `attempts` fois (attente croissante). */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw lastError;
}

/**
 * `fetch` qui réessaie (4 fois, attente croissante) quand la connexion coupe
 * (« fetch failed ») : un import de 30 minutes ne doit pas s'arrêter sur une micro-coupure.
 * Les réponses HTTP d'erreur ne sont pas réessayées : elles remontent telles quelles.
 */
export const retryingFetch: typeof fetch = async (input, init) => {
  let lastError: unknown;
  for (let i = 0; i < 5; i++) {
    try {
      return await fetch(input, init);
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
  }
  throw lastError;
};
