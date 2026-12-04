import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { publicEnv } from "@/lib/env";

/**
 * Client Supabase anonyme, sans cookie, pour les données publiques mises en cache
 * (`"use cache"` interdit la lecture des cookies). Soumis à la RLS comme un visiteur.
 */
export function createPublicClient() {
  return createClient<Database>(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
