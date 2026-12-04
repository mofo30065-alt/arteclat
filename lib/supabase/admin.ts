import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { publicEnv, serverEnv } from "@/lib/env";

/**
 * Client « service_role » : contourne la RLS. SERVEUR UNIQUEMENT.
 * À n'utiliser qu'après avoir vérifié les droits de l'appelant (création de commande,
 * changement d'IBAN après re-vérification du mot de passe, tâches planifiées…).
 */
export function createAdminClient() {
  return createClient<Database>(publicEnv.supabaseUrl, serverEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
