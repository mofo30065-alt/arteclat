import type { PublicSettings } from "./types";

/** Lien WhatsApp avec message prérempli, ou null si aucun numéro n'est renseigné (aucun numéro inventé). */
export function whatsappHref(contact: PublicSettings["contact"], message?: string): string | null {
  const number = contact.whatsapp_number?.replace(/[^\d]/g, "");
  if (!number) return null;
  const text = message ?? contact.whatsapp_default_message ?? "";
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
