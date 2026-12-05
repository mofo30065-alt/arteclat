import "server-only";

import { getAdmin, type AdminUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "./form";

/**
 * Chaque action de l'administration revérifie la session admin (le layout ne protège que
 * l'affichage) ; les écritures passent ensuite par la RLS ou par une fonction SQL qui revérifie
 * le rôle (D10).
 */
export async function adminSession() {
  const admin = await getAdmin();
  if (!admin) return null;
  return { admin, supabase: await createClient() };
}

export type AdminSession = { admin: AdminUser; supabase: Awaited<ReturnType<typeof createClient>> };

export const FORBIDDEN: ActionState = {
  ok: false,
  message: "Action réservée à l'administrateur. Reconnectez-vous.",
};

/** Message lisible pour une erreur Supabase inattendue (détail dans les journaux serveur). */
export function failed(context: string, error: { message: string }): ActionState {
  console.error(`Admin, ${context} :`, error.message);
  return { ok: false, message: "L'enregistrement a échoué. Réessayez." };
}
