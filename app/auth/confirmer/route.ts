import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/magic-link";
import { createClient } from "@/lib/supabase/server";

/**
 * Arrivée depuis le lien magique (spec 15) : ouvre la session, rattache au compte les commandes
 * passées avec la même adresse (désormais vérifiée), puis mène à l'espace client.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const raw = url.searchParams.get("type") as EmailOtpType | null;
  // Anciens liens (`magiclink`, `signup`) : vérifiés en « email », qui couvre les deux jetons (D88).
  const type: EmailOtpType | null = raw === "magiclink" || raw === "signup" ? "email" : raw;
  const next = safeNext(url.searchParams.get("next"));

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      const { error: claimError } = await supabase.rpc("claim_my_orders");
      if (claimError) console.error("Rattachement des commandes impossible :", claimError.message);
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/compte/connexion?lien=expire", url.origin));
}
