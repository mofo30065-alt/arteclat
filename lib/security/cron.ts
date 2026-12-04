import "server-only";

import { timingSafeEqual } from "node:crypto";

/** En-tête `Authorization: Bearer CRON_SECRET` des tâches planifiées (pg_cron via pg_net, D58). */
export function cronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  return (
    !!secret &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  );
}
