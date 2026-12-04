"use server";

import { verify } from "@/lib/security/sign";
import { createAdminClient } from "@/lib/supabase/admin";

/** Désabonnement d'un artiste suivi depuis le lien de l'e-mail 13 (lien signé, sans compte). */
export async function confirmUnfollow(
  _prev: { done?: boolean; error?: string },
  formData: FormData,
): Promise<{ done?: boolean; error?: string }> {
  const email = String(formData.get("e") ?? "").toLowerCase();
  const artistId = String(formData.get("a") ?? "");
  if (!verify(String(formData.get("s") ?? ""), "follow", email, artistId)) {
    return { error: "Ce lien n'est pas valide." };
  }
  const { error } = await createAdminClient()
    .from("artist_follows")
    .delete()
    .ilike("email", email)
    .eq("artist_id", artistId);
  return error ? { error: "Désabonnement impossible. Réessayez." } : { done: true };
}
