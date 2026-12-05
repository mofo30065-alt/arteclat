"use server";

import { render } from "@react-email/render";
import { ContactMessageEmail, contactSubject } from "@/lib/email/templates/Site";
import { sendEmail } from "@/lib/email/transport";
import { emailContext } from "@/lib/order/server";
import { formatDateTime } from "@/lib/order/transfer";
import { allowRequest, clientIp, verifyTurnstile } from "@/lib/security/request";
import { getPublicSettings } from "@/lib/site/data";
import { contactSchema, type ContactInput } from "./schema";

export type ContactResult =
  { ok: true; message: string } | { ok: false; message: string; errors?: Record<string, string> };

/**
 * Message du formulaire de contact, transmis à l'adresse de l'administrateur avec l'adresse du
 * visiteur en « répondre à ». Rien n'est envoyé au visiteur (le formulaire ne peut pas servir à
 * écrire à un tiers). Protections : champ piège, Turnstile, 5 messages par heure et par IP.
 */
export async function sendContactMessage(
  input: ContactInput & { website?: string },
  turnstileToken: string | null,
): Promise<ContactResult> {
  const thanks =
    "Merci, votre message est bien envoyé. Nous vous répondons par e-mail au plus vite.";
  if (input.website) return { ok: true, message: thanks };

  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, message: "Certains champs sont à corriger.", errors };
  }

  const ip = await clientIp();
  if (!(await allowRequest("contact", ip, 5, 3600))) {
    return {
      ok: false,
      message: "Trop de messages envoyés depuis cette connexion. Réessayez dans une heure.",
    };
  }
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return { ok: false, message: "La vérification anti-robot a échoué. Réessayez." };
  }

  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  const s = await getPublicSettings();
  const fallback = s.company.email.includes("@")
    ? ` Écrivez-nous directement à ${s.company.email}.`
    : "";
  if (!to && process.env.NODE_ENV === "production") {
    console.error("Contact : ADMIN_NOTIFICATION_EMAIL manquante.");
    return { ok: false, message: `Le message n'a pas pu être envoyé.${fallback}` };
  }

  const d = parsed.data;
  const m = {
    name: d.name,
    email: d.email,
    phone: d.phone,
    topic: d.topic,
    orderNumber: d.order_number,
    message: d.message,
    sentAt: formatDateTime(new Date().toISOString()),
  };
  const el = ContactMessageEmail({ ctx: emailContext(s), m });
  try {
    await sendEmail({
      to: to ?? "admin (ADMIN_NOTIFICATION_EMAIL non renseignée)",
      subject: contactSubject(m),
      html: await render(el),
      text: await render(el, { plainText: true }),
      replyTo: d.email,
    });
  } catch (e) {
    console.error("Contact : envoi impossible :", e);
    return { ok: false, message: `Le message n'a pas pu être envoyé.${fallback}` };
  }
  return { ok: true, message: thanks };
}
