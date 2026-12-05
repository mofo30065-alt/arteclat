import { getAdmin } from "@/lib/auth";
import { csvDate, toCsv } from "@/lib/admin/csv";
import { newsletterLink } from "@/lib/newsletter";
import { createClient } from "@/lib/supabase/server";

/**
 * Export des abonnés confirmés avec la preuve du consentement (date, double opt-in, origine,
 * IP) : à conserver pour la CNIL. Admin uniquement. La dernière colonne est le lien de
 * désinscription personnel, à insérer dans chaque lettre (14.6).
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
    [
      "E-mail",
      "Consentement le",
      "Confirmé le (double opt-in)",
      "Origine",
      "Adresse IP",
      "Lien de désinscription",
    ],
    data.map((s) => [
      s.email,
      csvDate(s.consent_at),
      csvDate(s.confirmed_at),
      s.source,
      s.ip as string | null,
      newsletterLink("desinscription", s.email),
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
