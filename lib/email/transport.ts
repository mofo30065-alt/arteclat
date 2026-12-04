import "server-only";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Resend } from "resend";

export type EmailAttachment = {
  filename: string;
  content: Buffer;
  contentType: string;
  /** Image intégrée au corps du message (`<img src="cid:…">`). */
  contentId?: string;
};

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
};

/** Dossier des e-mails écrits sur disque quand Resend n'est pas configuré (développement, tests). */
export const DEV_EMAIL_DIR = path.join(process.cwd(), ".emails");

export function emailMode(): "resend" | "fichier" {
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.NODE_ENV === "production") {
    throw new Error("RESEND_API_KEY manquante : impossible d'envoyer les e-mails en production.");
  }
  return "fichier";
}

/**
 * Envoi d'un e-mail transactionnel (spec 19) depuis le domaine authentifié (EMAIL_FROM, 13.5).
 * Sans clé Resend hors production, le message est écrit dans `.emails/` (HTML, texte, pièces
 * jointes) pour pouvoir le relire et le tester (D53).
 */
export async function sendEmail(email: OutgoingEmail): Promise<string> {
  if (emailMode() === "resend") {
    const from = process.env.EMAIL_FROM;
    if (!from) throw new Error("EMAIL_FROM manquante.");
    const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      replyTo: email.replyTo,
      attachments: email.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
        contentId: a.contentId,
      })),
    });
    if (error || !data) throw new Error(`Resend : ${error?.message ?? "réponse vide"}`);
    return data.id;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const slug = email.subject
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .slice(0, 60)
    .toLowerCase();
  const dir = path.join(DEV_EMAIL_DIR, `${stamp}-${slug}`);
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, "message.json"),
    JSON.stringify(
      {
        to: email.to,
        subject: email.subject,
        replyTo: email.replyTo ?? null,
        attachments: (email.attachments ?? []).map((a) => a.filename),
      },
      null,
      2,
    ),
  );
  // Les images intégrées sont réécrites en chemin local pour ouvrir le HTML dans un navigateur.
  let html = email.html;
  for (const a of email.attachments ?? []) {
    await writeFile(path.join(dir, a.filename), a.content);
    if (a.contentId) html = html.replaceAll(`cid:${a.contentId}`, a.filename);
  }
  await writeFile(path.join(dir, "message.html"), html);
  await writeFile(path.join(dir, "message.txt"), email.text);
  return `fichier:${dir}`;
}
