import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signature des liens envoyés par e-mail (désinscription d'un artiste suivi) : HMAC-SHA256 avec
 * une clé dérivée de la clé secrète Supabase, toujours présente côté serveur et jamais exposée.
 */
function key(): Buffer {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante.");
  return createHash("sha256").update(`art-eclat:liens:${secret}`).digest();
}

export function sign(...parts: string[]): string {
  return createHmac("sha256", key()).update(parts.join("\n")).digest("base64url").slice(0, 32);
}

export function verify(signature: string | null | undefined, ...parts: string[]): boolean {
  if (!signature) return false;
  const a = Buffer.from(sign(...parts));
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
