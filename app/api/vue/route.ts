import { createHash } from "node:crypto";
import { after } from "next/server";
import { normalizeVisit } from "@/lib/analytics/visit";
import { getAdmin } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { clientIp } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";

const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());

/**
 * Enregistre une page vue (D1) : ni cookie ni IP conservés. Empreinte du visiteur =
 * sha256(sel du jour + IP + navigateur), le sel dérivant d'un secret serveur et de la date :
 * impossible de relier deux journées. Réponse immédiate, écriture après la réponse.
 */
export async function POST(request: Request) {
  const secret = process.env.ANALYTICS_SALT_SECRET;
  if (!secret) return new Response(null, { status: 204 });
  let body: { url?: unknown; referrer?: unknown } = {};
  try {
    const text = await request.text();
    if (text.length > 4000) return new Response(null, { status: 204 });
    body = JSON.parse(text) as typeof body;
  } catch {
    return new Response(null, { status: 204 });
  }
  const ua = request.headers.get("user-agent") ?? "";
  const visit = normalizeVisit(
    { url: body.url, referrer: body.referrer, ua },
    new URL(publicEnv.siteUrl).hostname,
  );
  if (!visit) return new Response(null, { status: 204 });
  // Les visites de l'administrateur ne comptent pas.
  if (request.headers.get("cookie")?.includes("-auth-token") && (await getAdmin())) {
    return new Response(null, { status: 204 });
  }
  const ip = (await clientIp()) ?? "0.0.0.0";
  const day = today();
  const salt = createHash("sha256").update(`${secret}:${day}`).digest("hex");
  const visitorHash = createHash("sha256").update(`${salt}:${ip}:${ua}`).digest("hex").slice(0, 32);
  const country = request.headers.get("x-vercel-ip-country")?.slice(0, 2).toUpperCase() || null;

  after(async () => {
    const db = createAdminClient();
    let artworkId: string | null = null;
    if (visit.artworkSlug) {
      const { data } = await db
        .from("artworks")
        .select("id")
        .eq("slug", visit.artworkSlug)
        .maybeSingle();
      artworkId = data?.id ?? null;
    }
    const { error } = await db.from("page_views").insert({
      day,
      visitor_hash: visitorHash,
      path: visit.path,
      artwork_id: artworkId,
      referrer_host: visit.referrer_host,
      utm_source: visit.utm_source,
      utm_medium: visit.utm_medium,
      utm_campaign: visit.utm_campaign,
      device: visit.device,
      country,
    });
    if (error) console.error("Mesure d'audience :", error.message);
  });
  return new Response(null, { status: 204 });
}
