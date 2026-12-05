"use server";

import { confirmNewsletter, unsubscribeNewsletter, verifyNewsletterLink } from "@/lib/newsletter";

export type LinkActionState = { done?: boolean; error?: string };

/** Confirmation de l'inscription (lien signé de l'e-mail de double opt-in, 14.6). */
export async function confirmNewsletterAction(
  _prev: LinkActionState,
  fd: FormData,
): Promise<LinkActionState> {
  const e = String(fd.get("e") ?? "");
  if (!verifyNewsletterLink("confirmer", e, String(fd.get("s") ?? ""))) {
    return { error: "Ce lien n'est pas valide." };
  }
  return (await confirmNewsletter(e))
    ? { done: true }
    : { error: "Confirmation impossible. Réessayez." };
}

/** Désinscription en un clic (lien signé présent dans chaque lettre, 14.6). */
export async function unsubscribeNewsletterAction(
  _prev: LinkActionState,
  fd: FormData,
): Promise<LinkActionState> {
  const e = String(fd.get("e") ?? "");
  if (!verifyNewsletterLink("desinscription", e, String(fd.get("s") ?? ""))) {
    return { error: "Ce lien n'est pas valide." };
  }
  return (await unsubscribeNewsletter(e))
    ? { done: true }
    : { error: "Désinscription impossible. Réessayez." };
}
