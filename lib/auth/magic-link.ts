import "server-only";

import { render } from "@react-email/render";
import { MagicLinkEmail, magicLinkSubject } from "@/lib/email/templates/Lifecycle";
import { sendEmail } from "@/lib/email/transport";
import { publicEnv } from "@/lib/env";
import { emailContext } from "@/lib/order/server";
import { getPublicSettings } from "@/lib/site/data";
import { createAdminClient } from "@/lib/supabase/admin";

/** Chemin interne uniquement (jamais d'adresse externe après la connexion). */
export function safeNext(next: string | null | undefined): string {
  return next && /^\/(?!\/)[\w\-/.?=&%]*$/.test(next) ? next : "/compte";
}

/**
 * Lien magique de l'espace client (spec 15) : généré par Supabase (compte créé au besoin),
 * envoyé par nos soins avec notre gabarit et notre domaine d'envoi (et non le service d'e-mails
 * de Supabase, limité). Le lien mène à `/auth/confirmer`, qui ouvre la session côté serveur.
 * Les comptes administrateurs ne se connectent jamais par lien magique (mot de passe seulement).
 * Renvoie `true` aussi quand rien n'est envoyé volontairement (pas d'indice sur les comptes).
 */
export async function sendMagicLink(email: string, next?: string): Promise<boolean> {
  const db = createAdminClient();
  const clean = email.trim().toLowerCase();

  // Peu d'administrateurs : on compare leur adresse une à une.
  const { data: admins } = await db.from("profiles").select("id").eq("role", "admin");
  for (const a of admins ?? []) {
    const { data: u } = await db.auth.admin.getUserById(a.id);
    if (u?.user?.email?.toLowerCase() === clean) return true;
  }

  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: clean });
  if (error || !data?.properties?.hashed_token) {
    console.error("Lien magique impossible :", error?.message);
    return false;
  }
  const url = `${publicEnv.siteUrl}/auth/confirmer?${new URLSearchParams({
    token_hash: data.properties.hashed_token,
    // « email » : accepte le jeton d'inscription (première connexion d'une adresse) comme celui
    // de connexion (compte existant). « magiclink » échouait pour une adresse nouvelle (D88).
    type: "email",
    next: safeNext(next),
  })}`;
  const s = await getPublicSettings();
  const el = MagicLinkEmail({ ctx: emailContext(s), url });
  try {
    await sendEmail({
      to: clean,
      subject: magicLinkSubject(),
      html: await render(el),
      text: await render(el, { plainText: true }),
    });
    return true;
  } catch (e) {
    console.error("Envoi du lien magique impossible :", e);
    return false;
  }
}
