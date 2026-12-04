import { processOutbox } from "@/lib/email/outbox";
import { cronAuthorized } from "@/lib/security/cron";

/**
 * Envoi des e-mails en attente (`email_outbox`) : relances, nouvelles tentatives après un échec,
 * e-mails à date (avis à J+7) et filet de sécurité si l'envoi immédiat n'a pas eu lieu. Appelée
 * toutes les 5 minutes par pg_cron (D58), avec l'en-tête `Authorization: Bearer CRON_SECRET`.
 */
async function handle(request: Request) {
  if (!cronAuthorized(request)) return new Response("Non autorisé.", { status: 401 });
  const sent = await processOutbox({ limit: 50 });
  return Response.json({ sent });
}

export const GET = handle;
export const POST = handle;
