import { ProfileForms } from "@/components/account/ProfileForms";
import { getCustomer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Mes informations (spec 15). */
export default async function InformationsPage() {
  const customer = await getCustomer();
  if (!customer) return null;
  const supabase = await createClient();
  const [{ data: profile }, { data: nl }] = await Promise.all([
    supabase
      .from("profiles")
      .select("first_name, last_name, phone")
      .eq("id", customer.id)
      .maybeSingle(),
    createAdminClient()
      .from("newsletter_subscribers")
      .select("unsubscribed_at")
      .eq("email", customer.email.toLowerCase())
      .maybeSingle(),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="font-heading text-[24px] uppercase tracking-[0.06em]">Mes informations</h1>
      <ProfileForms
        profile={{
          first_name: profile?.first_name ?? "",
          last_name: profile?.last_name ?? "",
          phone: profile?.phone ?? "",
          email: customer.email,
        }}
        newsletter={!!nl && !nl.unsubscribed_at}
      />
    </div>
  );
}
