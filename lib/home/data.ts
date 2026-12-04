import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { HomeRow } from "./sections";

/**
 * Lignes actives de `home_sections` (la politique RLS ne renvoie que `enabled` au public).
 * Cache invalidé par l'admin avec `revalidateTag("home")` ; à défaut, rafraîchi en quelques minutes.
 */
export async function getHomeRows(): Promise<HomeRow[]> {
  "use cache";
  cacheTag("home");
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("home_sections")
    .select("id, type, position, enabled, content")
    .eq("enabled", true)
    .order("position");
  if (error) throw new Error(`Lecture de l'accueil impossible : ${error.message}`);
  return data;
}
