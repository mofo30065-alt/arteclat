"use server";

import { z } from "zod";
import { requestNewsletter } from "@/lib/newsletter";
import { allowRequest, clientIp } from "@/lib/security/request";

export type NewsletterState =
  { status: "idle" } | { status: "success" } | { status: "error"; message: string; email?: string };

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254)),
  consent: z.literal("on"),
});

/**
 * Inscription à la newsletter (spec 7.6, 14.6) : consentement explicite (case non pré-cochée)
 * et preuve conservée (date, IP, source), puis e-mail de confirmation (double opt-in) : l'adresse
 * ne reçoit rien tant qu'elle n'est pas confirmée.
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

  const ip = await clientIp();
  // Au plus 5 demandes par heure et par adresse IP (envoi d'e-mails de confirmation).
  if (!(await allowRequest("newsletter", ip, 5, 3600))) {
    return {
      status: "error",
      email,
      message: "Trop de demandes depuis cette connexion. Réessayez un peu plus tard.",
    };
  }
  const ok = await requestNewsletter({ email: parsed.data.email, source: "pied-de-page", ip });
  if (!ok) {
    return {
      status: "error",
      email,
      message: "L'inscription n'a pas pu être enregistrée. Réessayez dans un instant.",
    };
  }
  return { status: "success" };
}
