import "server-only";

import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const ORDER_NUMBER = /^AE-\d{2}-\d{5,}$/;
export const ORDER_TOKEN = /^[a-f0-9]{48}$/;

/** Jeton d'accès égal à celui de la commande (comparaison à temps constant). */
export function sameToken(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Le lien `/commande/confirmation/[numero]?t=[jeton]` est-il valide ? Utilisé par le proxy pour
 * répondre 404 avant tout rendu (spec 22, test 11) ; la page revérifie de son côté.
 */
export async function orderTokenValid(number: string, token: string | null): Promise<boolean> {
  if (!ORDER_NUMBER.test(number) || !token || !ORDER_TOKEN.test(token)) return false;
  const { data } = await createAdminClient()
    .from("orders")
    .select("access_token")
    .eq("number", number)
    .maybeSingle();
  return !!data && sameToken(data.access_token, token);
}
