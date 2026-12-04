import type { Metadata } from "next";
import Link from "next/link";
import { TrackingForm } from "@/components/order/TrackingForm";

export const metadata: Metadata = {
  title: "Suivre ma commande",
  description: "Recevez par e-mail le lien sécurisé vers votre commande Art Éclat.",
};

/** Suivi de commande sans compte (spec 12.7). */
export default function TrackingPage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-12 sm:px-8 sm:py-16">
      <h1 className="font-heading text-[24px] uppercase tracking-[0.06em] md:text-[30px]">
        Suivre ma commande
      </h1>
      <p className="mt-4 mb-8 text-[16px] leading-relaxed">
        Indiquez votre numéro de commande (il figure dans l&apos;objet de nos e-mails, par exemple
        AE-26-00123) et l&apos;adresse e-mail utilisée. Nous vous envoyons aussitôt un lien sécurisé
        vers votre commande : son avancement, vos documents et, si elle n&apos;est pas encore payée,
        nos coordonnées de virement.
      </p>
      <TrackingForm turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null} />
      <p className="mt-10 text-[15px] text-text-muted">
        Vous avez un espace client ?{" "}
        <Link href="/compte" className="text-text underline underline-offset-4">
          Retrouvez toutes vos commandes
        </Link>
        .
      </p>
    </div>
  );
}
