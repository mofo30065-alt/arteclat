import "server-only";

import { createClient } from "@/lib/supabase/server";

export type AdminUser = { id: string; email: string | null };

/**
 * Renvoie l'administrateur connecté, ou null.
 * Le JWT est vérifié (getClaims) et le rôle lu en base : jamais depuis user_metadata.
 */
export async function getAdmin(): Promise<AdminUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.claims.sub)
    .maybeSingle();

  if (profile?.role !== "admin") return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
}
