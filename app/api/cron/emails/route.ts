import { timingSafeEqual } from "node:crypto";
import { processOutbox } from "@/lib/email/outbox";

/**
 * Envoi des e-mails en attente (`email_outbox`) : nouvelles tentatives après un échec, et
 * filet de sécurité si l'envoi immédiat qui suit la commande n'a pas eu lieu. Appelée par la
 * tâche planifiée (toutes les 5 minutes), avec l'en-tête `Authorization: Bearer CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (
    !secret ||
    given.length !== expected.length ||
    !timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  ) {
    return new Response("Non autorisé.", { status: 401 });
  }
  const sent = await processOutbox({ limit: 50 });
  return Response.json({ sent });
}
