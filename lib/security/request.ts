import "server-only";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

/** Adresse IP du visiteur (en-têtes de l'hébergeur), ou `null` si elle est absente ou invalide. */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const raw = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "";
  return z.union([z.ipv4(), z.ipv6()]).safeParse(raw).success ? raw : null;
}

/**
 * Limitation de débit (spec 12.4) : `max` appels par fenêtre de `windowSeconds` pour une action
 * et une IP. L'IP n'est jamais stockée en clair (empreinte salée). En cas de panne de la base,
 * on laisse passer : la commande elle-même reste protégée par ses propres contrôles.
 */
export async function allowRequest(
  action: string,
  ip: string | null,
  max: number,
  windowSeconds: number,
) {
  const salt = process.env.ANALYTICS_SALT_SECRET ?? "";
  const key = `${action}:${createHash("sha256")
    .update(`${salt}:${ip ?? "inconnue"}`)
    .digest("hex")
    .slice(0, 32)}`;
  const { data, error } = await createAdminClient().rpc("rate_limit_hit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("Limitation de débit indisponible :", error.message);
    return true;
  }
  return data === true;
}

/**
 * Protection anti-robot invisible Cloudflare Turnstile (spec 12.4). Sans clé secrète configurée,
 * la vérification est ignorée (développement) ; la limitation de débit reste active.
 */
export async function verifyTurnstile(token: string | null, ip: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  }
}
