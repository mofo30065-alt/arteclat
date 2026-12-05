import Link from "next/link";
import { saveBankDetails } from "@/app/bif/(gestion)/parametres/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { AdminTitle, Section, TextInput } from "@/components/admin/fields";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

/**
 * Coordonnées bancaires (spec 16.7, D4) : mot de passe ressaisi, IBAN saisi deux fois, alerte
 * e-mail A3, journal. Les commandes qui attendent un virement reçoivent les nouvelles coordonnées.
 */
export default async function AdminBankPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").select("data").eq("id", 1).single();
  if (error) throw new Error(error.message);
  const bank = ((data.data as Record<string, unknown>).bank ?? {}) as Record<string, unknown>;
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .in("status", ["pending_payment", "payment_partial"]);
  const iban = String(bank.iban ?? "");
  const masked = iban.length > 8 ? `${iban.slice(0, 4)} •••• •••• ${iban.slice(-4)}` : "—";

  return (
    <section className="max-w-3xl space-y-6">
      <Link href="/bif/parametres" className="text-[14px] underline underline-offset-4">
        ← Paramètres
      </Link>
      <AdminTitle>Coordonnées bancaires</AdminTitle>

      <dl className="grid gap-x-6 gap-y-2 rounded-[6px] border border-border bg-white p-5 text-[14px] sm:grid-cols-[max-content_1fr]">
        <dt className="text-text-muted">Titulaire</dt>
        <dd>{String(bank.account_holder ?? "—")}</dd>
        <dt className="text-text-muted">IBAN actuel</dt>
        <dd className="font-mono">{masked}</dd>
        <dt className="text-text-muted">BIC</dt>
        <dd className="font-mono">{String(bank.bic ?? "—")}</dd>
        <dt className="text-text-muted">Banque</dt>
        <dd>{String(bank.bank_name ?? "—")}</dd>
        {typeof bank.updated_at === "string" && (
          <>
            <dt className="text-text-muted">Dernière modification</dt>
            <dd>
              {new Intl.DateTimeFormat("fr-FR", {
                dateStyle: "long",
                timeStyle: "short",
                timeZone: "Europe/Paris",
              }).format(new Date(bank.updated_at))}
            </dd>
          </>
        )}
      </dl>
      {bank.is_demo === true && (
        <p
          role="note"
          className="rounded-[6px] border border-error bg-white p-4 text-[14px] text-error"
        >
          Ce sont des coordonnées de démonstration : aucune commande ne peut être passée en
          production tant que le véritable IBAN n&apos;est pas enregistré.
        </p>
      )}

      <AdminForm
        action={saveBankDetails}
        submitLabel="Enregistrer les nouvelles coordonnées"
        confirm="Confirmez-vous le changement des coordonnées bancaires ? Tous les virements à venir iront sur ce compte."
      >
        <Section
          title="Nouvelles coordonnées"
          description={
            <>
              Recopiez l&apos;IBAN depuis votre RIB, puis saisissez-le une seconde fois. Une alerte
              est envoyée à l&apos;adresse administrateur et la modification est inscrite au
              journal.
              {count ? (
                <strong className="mt-2 block text-text">
                  {count} commande{count > 1 ? "s attendent" : " attend"} un virement :{" "}
                  {count > 1 ? "leurs clients recevront" : "son client recevra"} les nouvelles
                  coordonnées par e-mail.
                </strong>
              ) : null}
            </>
          }
        >
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput
              label="Titulaire du compte"
              name="account_holder"
              form="banque"
              required
              defaultValue={String(bank.is_demo === true ? "" : (bank.account_holder ?? ""))}
              hint="Saisissez le nom exact du titulaire du compte. Il peut s'agir d'un gestionnaire mandaté ; ce nom sera affiché aux clients."
              className="md:col-span-2"
            />
            <TextInput
              label="IBAN"
              name="iban"
              form="banque"
              required
              autoComplete="off"
              placeholder="FR76 …"
              className="md:col-span-2"
            />
            <TextInput
              label="IBAN (seconde saisie)"
              name="iban_confirmation"
              form="banque"
              required
              autoComplete="off"
              hint="Saisissez-le à nouveau, sans copier-coller."
              className="md:col-span-2"
            />
            <TextInput
              label="BIC"
              name="bic"
              form="banque"
              required
              autoComplete="off"
              placeholder="AGRIFRPPXXX"
            />
            <TextInput label="Nom de la banque" name="bank_name" form="banque" />
          </div>
        </Section>
        <Section title="Vérification">
          <TextInput
            label="Votre mot de passe administrateur"
            name="password"
            form="banque"
            type="password"
            required
            autoComplete="current-password"
          />
        </Section>
      </AdminForm>
    </section>
  );
}
