import "server-only";

import { render } from "@react-email/render";
import { NewsletterConfirmEmail, newsletterConfirmSubject } from "@/lib/email/templates/Site";
import { sendEmail } from "@/lib/email/transport";
import { publicEnv } from "@/lib/env";
import { emailContext } from "@/lib/order/server";
import { sign, verify } from "@/lib/security/sign";
import { getPublicSettings } from "@/lib/site/data";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Newsletter avec double opt-in (14.6) : l'inscription enregistre la preuve du consentement
 * (date, IP, origine) puis envoie un lien de confirmation signé. Seules les adresses confirmées
 * et non désinscrites peuvent recevoir la lettre (`confirmed_at`, `unsubscribed_at`).
 */

export const newsletterLink = (kind: "confirmer" | "desinscription", email: string) => {
  const e = email.trim().toLowerCase();
  return `${publicEnv.siteUrl}/newsletter/${kind}?${new URLSearchParams({
    e,
    s: sign(`newsletter-${kind}`, e),
  })}`;
};

export const verifyNewsletterLink = (
  kind: "confirmer" | "desinscription",
  email: string,
  signature: string | null | undefined,
) => verify(signature, `newsletter-${kind}`, email.trim().toLowerCase());

/**
 * Enregistre une demande d'inscription. `verified` : l'adresse est déjà prouvée (client connecté
 * par lien magique), l'inscription est confirmée sans e-mail. Renvoie `false` en cas d'échec.
 */
export async function requestNewsletter(opts: {
  email: string;
  source: string;
  ip: string | null;
  verified?: boolean;
}): Promise<boolean> {
  const db = createAdminClient();
  const email = opts.email.trim().toLowerCase();
  const { data: existing } = await db
    .from("newsletter_subscribers")
    .select("confirmed_at, unsubscribed_at")
    .eq("email", email)
    .maybeSingle();
  const active = !!existing?.confirmed_at && !existing.unsubscribed_at;
  if (active) return true; // Déjà inscrit et confirmé : rien à refaire.

  const now = new Date().toISOString();
  const { error } = await db.from("newsletter_subscribers").upsert(
    {
      email,
      consent_at: now,
      source: opts.source,
      ip: opts.ip,
      unsubscribed_at: null,
      // Une réinscription après désinscription se confirme à nouveau.
      confirmed_at: opts.verified ? now : null,
    },
    { onConflict: "email" },
  );
  if (error) {
    console.error("Inscription newsletter impossible :", error.message);
    return false;
  }
  if (opts.verified) return true;

  try {
    const s = await getPublicSettings();
    const el = NewsletterConfirmEmail({
      ctx: emailContext(s),
      confirmUrl: newsletterLink("confirmer", email),
    });
    await sendEmail({
      to: email,
      subject: newsletterConfirmSubject(),
      html: await render(el),
      text: await render(el, { plainText: true }),
    });
  } catch (e) {
    // L'inscription reste « à confirmer » : aucune lettre ne partira sans confirmation.
    console.error("E-mail de confirmation newsletter non envoyé :", e);
  }
  return true;
}

export async function confirmNewsletter(email: string): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("newsletter_subscribers")
    .update({ confirmed_at: new Date().toISOString() })
    .eq("email", email.trim().toLowerCase())
    .is("confirmed_at", null)
    .is("unsubscribed_at", null);
  return !error;
}

export async function unsubscribeNewsletter(email: string): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("newsletter_subscribers")
    .update({ unsubscribed_at: new Date().toISOString() })
    .eq("email", email.trim().toLowerCase())
    .is("unsubscribed_at", null);
  return !error;
}
