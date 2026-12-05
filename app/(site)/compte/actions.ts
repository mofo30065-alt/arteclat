"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCustomer } from "@/lib/auth";
import { safeNext, sendMagicLink } from "@/lib/auth/magic-link";
import { requestNewsletter } from "@/lib/newsletter";
import { allowRequest, clientIp, verifyTurnstile } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Actions de l'espace client (spec 15). Toutes vérifient la session côté serveur. */

export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string> };

// ---------------------------------------------------------------------------
// Connexion par lien magique
// ---------------------------------------------------------------------------
export async function requestMagicLink(
  input: { email: string; next?: string },
  turnstileToken: string | null,
): Promise<FormState> {
  const parsed = z.email("Adresse e-mail invalide.").safeParse(String(input.email ?? "").trim());
  if (!parsed.success) return { ok: false, errors: { email: "Adresse e-mail invalide." } };
  const ip = await clientIp();
  if (!(await allowRequest("lien-magique", ip, 5, 600))) {
    return {
      ok: false,
      message: "Trop de demandes. Patientez quelques minutes avant de réessayer.",
    };
  }
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return { ok: false, message: "La vérification anti-robot a échoué. Rechargez la page." };
  }
  const sent = await sendMagicLink(parsed.data, safeNext(input.next));
  if (!sent) {
    return { ok: false, message: "L'envoi a échoué. Réessayez dans un instant ou contactez-nous." };
  }
  return {
    ok: true,
    message: `C'est envoyé ! Ouvrez l'e-mail reçu à ${parsed.data} et cliquez sur « Me connecter ». Le lien est valable une heure.`,
  };
}

export async function signOutCustomer() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

// ---------------------------------------------------------------------------
// Mes informations
// ---------------------------------------------------------------------------
const profileSchema = z.object({
  first_name: z.string().trim().max(100),
  last_name: z.string().trim().max(100),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((v) => v === "" || /^\+?[\d\s.()-]{6,}$/.test(v), "Numéro de téléphone invalide."),
});

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const customer = await getCustomer();
  if (!customer) return { ok: false, message: "Votre session a expiré. Reconnectez-vous." };
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, errors };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      first_name: parsed.data.first_name || null,
      last_name: parsed.data.last_name || null,
      phone: parsed.data.phone || null,
    })
    .eq("id", customer.id);
  if (error) return { ok: false, message: "Enregistrement impossible. Réessayez." };
  return { ok: true, message: "Vos informations sont enregistrées." };
}

export async function setNewsletter(subscribed: boolean): Promise<FormState> {
  const customer = await getCustomer();
  if (!customer) return { ok: false, message: "Votre session a expiré. Reconnectez-vous." };
  const db = createAdminClient();
  const now = new Date().toISOString();
  // Adresse prouvée par le lien de connexion : inscription confirmée sans e-mail (14.6).
  const error = subscribed
    ? !(await requestNewsletter({
        email: customer.email,
        source: "espace-client",
        ip: await clientIp(),
        verified: true,
      }))
    : (
        await db
          .from("newsletter_subscribers")
          .update({ unsubscribed_at: now })
          .eq("email", customer.email.toLowerCase())
      ).error;
  if (error) return { ok: false, message: "Enregistrement impossible. Réessayez." };
  return {
    ok: true,
    message: subscribed
      ? "Vous êtes inscrit(e) à la newsletter."
      : "Vous ne recevrez plus la newsletter.",
  };
}

/**
 * Suppression du compte (RGPD) : le compte et le profil sont supprimés ; les commandes restent
 * (pièces comptables conservées 10 ans), détachées du compte.
 */
export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const customer = await getCustomer();
  if (!customer) return { ok: false, message: "Votre session a expiré. Reconnectez-vous." };
  if (
    String(formData.get("confirm") ?? "")
      .trim()
      .toUpperCase() !== "SUPPRIMER"
  ) {
    return { ok: false, errors: { confirm: "Saisissez SUPPRIMER pour confirmer." } };
  }
  const db = createAdminClient();
  const { data: profile } = await db.from("profiles").select("role").eq("id", customer.id).single();
  if (profile?.role === "admin") {
    return { ok: false, message: "Un compte administrateur ne peut pas être supprimé ici." };
  }
  await db.from("artist_follows").delete().eq("user_id", customer.id);
  const { error } = await db.auth.admin.deleteUser(customer.id);
  if (error) return { ok: false, message: "Suppression impossible. Contactez-nous." };
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/?compte=supprime");
}

// ---------------------------------------------------------------------------
// Artistes suivis
// ---------------------------------------------------------------------------
export async function unfollowArtist(artistId: string): Promise<FormState> {
  const customer = await getCustomer();
  if (!customer) return { ok: false, message: "Votre session a expiré. Reconnectez-vous." };
  const supabase = await createClient();
  // RLS : seuls ses propres abonnements (user_id) sont supprimables.
  const { error } = await supabase
    .from("artist_follows")
    .delete()
    .eq("artist_id", String(artistId))
    .eq("user_id", customer.id);
  if (error) return { ok: false, message: "Désabonnement impossible. Réessayez." };
  return { ok: true };
}
