import { getAdmin } from "@/lib/auth";
import { csvDate, toCsv } from "@/lib/admin/csv";
import { createClient } from "@/lib/supabase/server";

/**
 * Export des abonnés confirmés avec la preuve du consentement (date, double opt-in, origine,
 * IP) : à conserver pour la CNIL. Admin uniquement.
 */
export async function GET() {
  if (!(await getAdmin())) return new Response("Introuvable", { status: 404 });
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("newsletter_subscribers")
    .select("email, consent_at, confirmed_at, source, ip, unsubscribed_at")
    .not("confirmed_at", "is", null)
    .is("unsubscribed_at", null)
    .order("confirmed_at", { ascending: false });
  if (error) return new Response("Export impossible", { status: 500 });
  const csv = toCsv(
    ["E-mail", "Consentement le", "Confirmé le (double opt-in)", "Origine", "Adresse IP"],
    data.map((s) => [
      s.email,
      csvDate(s.consent_at),
      csvDate(s.confirmed_at),
      s.source,
      s.ip as string | null,
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="newsletter-art-eclat.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
