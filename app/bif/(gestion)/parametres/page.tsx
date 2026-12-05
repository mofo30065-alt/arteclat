import Link from "next/link";
import { saveSettings } from "@/app/bif/(gestion)/parametres/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import {
  AdminTitle,
  Checkbox,
  Section,
  SelectInput,
  TextArea,
  TextInput,
  linkButton,
} from "@/components/admin/fields";
import { centsToInput } from "@/lib/admin/form";
import { COMPANY_FIELDS } from "@/lib/admin/settings";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};
const s = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");

/** Paramètres (spec 16.7) : société, boutique, mentions légales, contact, réseaux, mesure, annonces. */
export default async function AdminSettingsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").select("data").eq("id", 1).single();
  if (error) throw new Error(error.message);
  const d = obj(data.data);
  const company = obj(d.company);
  const shop = obj(d.shop);
  const legal = obj(d.legal);
  const contact = obj(d.contact);
  const social = obj(d.social);
  const tracking = obj(d.tracking);
  const bank = obj(d.bank);
  const announcements = Array.isArray(d.announcements) ? d.announcements.map(s) : [];
  const ibanEnd = s(bank.iban).slice(-4);

  return (
    <section className="max-w-4xl space-y-6">
      <AdminTitle>Paramètres</AdminTitle>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-border bg-white p-5">
        <div>
          <h2 className="font-heading text-[13px] uppercase tracking-[0.08em]">
            Coordonnées bancaires
          </h2>
          <p className="text-[14px] text-text-muted">
            {s(bank.account_holder) || "Titulaire non renseigné"} · IBAN se terminant par{" "}
            {ibanEnd || "—"}
            {bank.is_demo === true && (
              <strong className="ml-2 text-error">
                Coordonnées de démonstration : à remplacer avant la mise en ligne.
              </strong>
            )}
          </p>
        </div>
        <Link href="/bif/parametres/banque" className={linkButton}>
          Modifier l&apos;IBAN
        </Link>
      </div>

      <AdminForm action={saveSettings} submitLabel="Enregistrer les paramètres">
        <Section
          title="Société"
          description="Ces informations figurent sur les factures, les certificats, les e-mails et les mentions légales."
        >
          <div className="grid gap-4 md:grid-cols-2">
            {COMPANY_FIELDS.map(([key, label]) => (
              <TextInput
                key={key}
                label={label}
                name={`company_${key}`}
                form="reglages"
                defaultValue={s(company[key])}
                required
                className={key === "address" || key === "host" ? "md:col-span-2" : ""}
              />
            ))}
          </div>
        </Section>

        <Section title="Boutique">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput
              label="Durée de réservation (jours)"
              name="shop_reservation_days"
              form="reglages"
              inputMode="numeric"
              defaultValue={s(shop.reservation_days)}
              required
              hint="L'œuvre reste réservée à l'acheteur pendant ce délai."
            />
            <TextInput
              label="Relance après (heures)"
              name="shop_reminder_after_hours"
              form="reglages"
              inputMode="numeric"
              defaultValue={s(shop.reminder_after_hours)}
              required
            />
            <TextInput
              label="Prolongation après paiement partiel (jours)"
              name="shop_partial_payment_extension_days"
              form="reglages"
              inputMode="numeric"
              defaultValue={s(shop.partial_payment_extension_days)}
              required
            />
            <TextInput
              label="Délai de rétractation (jours)"
              name="shop_withdrawal_days"
              form="reglages"
              inputMode="numeric"
              defaultValue={s(shop.withdrawal_days)}
              required
              hint="14 jours minimum (Code de la consommation)."
            />
            <TextInput
              label="Forfait de livraison (€)"
              name="shop_shipping_euros"
              form="reglages"
              inputMode="decimal"
              defaultValue={centsToInput(Number(shop.shipping_cents ?? 0))}
              required
            />
            <TextInput
              label="Délai de livraison affiché"
              name="shop_shipping_delay_label"
              form="reglages"
              defaultValue={s(shop.shipping_delay_label)}
            />
            <TextInput
              label="Régime de TVA"
              name="shop_vat_regime"
              form="reglages"
              defaultValue={s(shop.vat_regime)}
              hint="À valider avec l'expert-comptable (marge, droit commun…)."
            />
            <TextInput
              label="Version des CGV"
              name="shop_terms_version"
              form="reglages"
              defaultValue={s(shop.terms_version)}
              required
              hint="Changez-la à chaque modification des CGV : elle est enregistrée avec chaque commande."
            />
            <TextArea
              label="Mention TVA des factures"
              name="shop_vat_mention"
              form="reglages"
              defaultValue={s(shop.vat_mention)}
              rows={2}
              className="md:col-span-2"
            />
            <SelectInput
              label="Frais de retour en cas de rétractation"
              name="shop_return_costs_paid_by"
              form="reglages"
              defaultValue={s(shop.return_costs_paid_by)}
              options={[
                { value: "", label: "Non précisé" },
                { value: "client", label: "À la charge du client" },
                { value: "vendeur", label: "À la charge d'Art Éclat" },
              ]}
            />
          </div>
          <Checkbox
            label="Afficher « Carte bancaire ou prépayée — bientôt disponible » au paiement"
            name="shop_show_card_unavailable"
            form="reglages"
            defaultChecked={shop.show_card_unavailable !== false}
          />
          <Checkbox
            label="En-tête transparent sur le carrousel de l'accueil"
            name="shop_transparent_header"
            form="reglages"
            defaultChecked={shop.transparent_header === true}
          />
        </Section>

        <Section title="Médiation de la consommation">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput
              label="Médiateur"
              name="legal_mediator_name"
              form="reglages"
              defaultValue={s(legal.mediator_name)}
              required
            />
            <TextInput
              label="Site du médiateur"
              name="legal_mediator_url"
              form="reglages"
              defaultValue={s(legal.mediator_url)}
              placeholder="https://…"
            />
          </div>
        </Section>

        <Section title="Contact et réseaux">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput
              label="Numéro WhatsApp"
              name="contact_whatsapp_number"
              form="reglages"
              type="tel"
              defaultValue={s(contact.whatsapp_number)}
              placeholder="+33 6 12 34 56 78"
              hint="Vide : le bouton WhatsApp est masqué."
            />
            <TextInput
              label="Message WhatsApp prérempli"
              name="contact_whatsapp_default_message"
              form="reglages"
              defaultValue={s(contact.whatsapp_default_message)}
            />
            <TextInput
              label="Instagram"
              name="social_instagram"
              form="reglages"
              defaultValue={s(social.instagram)}
              placeholder="https://www.instagram.com/…"
            />
            <TextInput
              label="Facebook"
              name="social_facebook"
              form="reglages"
              defaultValue={s(social.facebook)}
              placeholder="https://www.facebook.com/…"
            />
          </div>
        </Section>

        <Section
          title="Mesure d'audience"
          description="Chargés uniquement après accord du visiteur dans le bandeau cookies. Les visites du tableau de bord sont comptées sans cookie."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput
              label="Google Analytics 4"
              name="tracking_ga4_measurement_id"
              form="reglages"
              defaultValue={s(tracking.ga4_measurement_id)}
              placeholder="G-XXXXXXX"
            />
            <TextInput
              label="Google Ads"
              name="tracking_google_ads_id"
              form="reglages"
              defaultValue={s(tracking.google_ads_id)}
              placeholder="AW-123456789"
            />
          </div>
        </Section>

        <div id="annonces" className="scroll-mt-6">
          <Section
            title="Bandeau d'annonce"
            description="Un message par ligne (6 au plus), affichés à tour de rôle en haut du site."
          >
            <TextArea
              label="Messages"
              name="announcements"
              form="reglages"
              defaultValue={announcements.join("\n")}
              rows={4}
            />
          </Section>
        </div>
      </AdminForm>
    </section>
  );
}
