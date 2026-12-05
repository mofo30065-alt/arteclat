import { getAdmin } from "@/lib/auth";
import { csvDate, toCsv } from "@/lib/admin/csv";
import { createClient } from "@/lib/supabase/server";

/** Export CSV des clients (admin uniquement ; le layout ne couvre pas les routes). */
export async function GET() {
  if (!(await getAdmin())) return new Response("Introuvable", { status: 404 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_customers", { p_limit: 1000 });
  if (error) return new Response("Export impossible", { status: 500 });
  const csv = toCsv(
    [
      "E-mail",
      "Prénom",
      "Nom",
      "Commandes",
      "Dernière commande",
      "Compte client",
      "Compte créé le",
      "Newsletter",
    ],
    data.map((c) => [
      c.email,
      c.first_name,
      c.last_name,
      c.orders_count,
      csvDate(c.last_order_at),
      c.has_account ? "oui" : "non",
      csvDate(c.account_created_at),
      c.newsletter ? "oui" : "non",
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clients-art-eclat.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
