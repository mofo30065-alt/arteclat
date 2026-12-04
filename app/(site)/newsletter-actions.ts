"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

export type NewsletterState =
  { status: "idle" } | { status: "success" } | { status: "error"; message: string; email?: string };

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254)),
  consent: z.literal("on"),
});

/**
 * Inscription à la newsletter (spec 7.6, 14.6) : consentement explicite (case non pré-cochée)
 * et preuve conservée (date, IP, source). L'e-mail de confirmation (double opt-in) arrive
 * avec les e-mails transactionnels ; d'ici là, l'adresse reste « non confirmée ».
 */
export async function subscribeNewsletter(
  _prev: NewsletterState,
  formData: FormData,
): Promise<NewsletterState> {
  // Champ piège invisible : un robot le remplit, un humain non. On répond « succès » sans rien écrire.
  if (formData.get("website")) return { status: "success" };

  const parsed = schema.safeParse({
    email: formData.get("email"),
    consent: formData.get("consent"),
  });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) {
    const consentMissing = parsed.error.issues.some((i) => i.path[0] === "consent");
    return {
      status: "error",
      email,
      message: consentMissing
        ? "Cochez la case pour accepter de recevoir la newsletter."
        : "Cette adresse e-mail ne semble pas valide.",
    };
  }

  const h = await headers();
  const rawIp = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "";
  // Colonne `inet` : une valeur d'en-tête mal formée ne doit pas faire échouer l'inscription.
  const ip = z.union([z.ipv4(), z.ipv6()]).safeParse(rawIp).success ? rawIp : null;

  const { error } = await createAdminClient().from("newsletter_subscribers").upsert(
    {
      email: parsed.data.email,
      consent_at: new Date().toISOString(),
      source: "pied-de-page",
      ip,
      unsubscribed_at: null,
    },
    { onConflict: "email" },
  );

  if (error) {
    console.error("Inscription newsletter impossible :", error.message);
    return {
      status: "error",
      email,
      message: "L'inscription n'a pas pu être enregistrée. Réessayez dans un instant.",
    };
  }
  return { status: "success" };
}
