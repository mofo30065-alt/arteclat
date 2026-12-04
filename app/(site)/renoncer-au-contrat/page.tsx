import type { Metadata } from "next";
import { Suspense } from "react";
import { WithdrawalForm } from "@/components/order/WithdrawalForm";
import { getCustomer } from "@/lib/auth";
import { ORDER_NUMBER } from "@/lib/order/token";
import { getPublicSettings } from "@/lib/site/data";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Renoncer au contrat",
  description:
    "Exercez en ligne votre droit de rétractation sur une commande Art Éclat : accusé de réception immédiat.",
};

/**
 * Fonction de rétractation en ligne (spec 14.3), accessible sans compte depuis le pied de page,
 * l'espace client et les e-mails (numéro de commande prérempli par le lien).
 */
export default function WithdrawalPage(props: PageProps<"/renoncer-au-contrat">) {
  return (
    <div className="mx-auto w-full max-w-[760px] px-4 py-12 sm:px-8 sm:py-16">
      <h1 className="font-heading text-[24px] uppercase tracking-[0.06em] md:text-[30px]">
        Renoncer au contrat
      </h1>
      <Suspense>
        <Intro />
      </Suspense>
      <Suspense fallback={<div className="skeleton h-96 w-full" />}>
        <Form {...props} />
      </Suspense>
    </div>
  );
}

async function Intro() {
  const s = await getPublicSettings();
  return (
    <div className="mt-4 mb-8 space-y-3 text-[16px] leading-relaxed">
      <p>
        Vous disposez de {s.shop.withdrawal_days} jours à compter de la réception de votre œuvre
        pour renoncer à votre achat, sans avoir à vous justifier. Remplissez ce formulaire : vous
        recevez immédiatement un accusé de réception par e-mail, avec la date et l&apos;heure de
        votre demande.
      </p>
      <p className="text-[15px] text-text-muted">
        Si votre commande n&apos;est pas encore payée, la rétractation l&apos;annule simplement :
        vous n&apos;avez rien à payer. Sinon, nous vous remboursons toutes les sommes versées,
        livraison comprise, au plus tard 14 jours après votre demande, une fois l&apos;œuvre
        récupérée ou la preuve de son expédition reçue.
      </p>
    </div>
  );
}

async function Form({ searchParams }: PageProps<"/renoncer-au-contrat">) {
  const sp = await searchParams;
  const raw = typeof sp.commande === "string" ? sp.commande.trim().toUpperCase() : "";
  const prefill = {
    number: ORDER_NUMBER.test(raw) ? raw : "",
    first_name: "",
    last_name: "",
    email: "",
  };
  const customer = await getCustomer();
  if (customer) {
    prefill.email = customer.email;
    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("first_name, last_name")
      .eq("id", customer.id)
      .maybeSingle();
    prefill.first_name = data?.first_name ?? "";
    prefill.last_name = data?.last_name ?? "";
    if (prefill.number && (!prefill.first_name || !prefill.last_name)) {
      const { data: order } = await supabase
        .from("orders")
        .select("first_name, last_name")
        .eq("number", prefill.number)
        .maybeSingle();
      prefill.first_name ||= order?.first_name ?? "";
      prefill.last_name ||= order?.last_name ?? "";
    }
  }
  return (
    <WithdrawalForm
      prefill={prefill}
      turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null}
    />
  );
}
