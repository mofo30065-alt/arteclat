import { updateTag } from "next/cache";
import { processOutbox } from "@/lib/email/outbox";
import { cronAuthorized } from "@/lib/security/cron";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Expirations et relances (spec 12.9), à la demande : la tâche horaire tourne déjà dans la base
 * (pg_cron, D58). Cette route sert à la lancer à la main ou depuis un autre planificateur ;
 * elle rafraîchit aussi le catalogue quand des œuvres sont remises en vente.
 */
async function handle(request: Request) {
  if (!cronAuthorized(request)) return new Response("Non autorisé.", { status: 401 });
  const { data, error } = await createAdminClient().rpc("process_reservations", {});
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if ((data as { expired?: number } | null)?.expired) updateTag("artworks");
  const sent = await processOutbox({ limit: 50 });
  return Response.json({ ...(data as object), sent });
}

export const GET = handle;
export const POST = handle;
