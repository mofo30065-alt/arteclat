import type { Metadata } from "next";
import { Suspense } from "react";
import { confirmNewsletterAction } from "@/app/(site)/newsletter/actions";
import { SignedLinkConfirm } from "@/components/content/SignedLinkConfirm";
import { verifyNewsletterLink } from "@/lib/newsletter";

export const metadata: Metadata = {
  title: "Confirmer votre inscription",
  robots: { index: false, follow: false },
};

/** Lien signé reçu par e-mail (newsletter, double opt-in 14.6). */
export default function NewsletterConfirmPage(props: PageProps<"/newsletter/confirmer">) {
  return (
    <div className="mx-auto w-full max-w-[600px] px-4 py-14 sm:px-8">
      <h1 className="mb-6 font-heading text-[24px] uppercase tracking-[0.06em]">
        Confirmer votre inscription
      </h1>
      <Suspense>
        <Content {...props} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: PageProps<"/newsletter/confirmer">) {
  const sp = await searchParams;
  const e = typeof sp.e === "string" ? sp.e.toLowerCase() : "";
  const s = typeof sp.s === "string" ? sp.s : "";
  if (!e || !verifyNewsletterLink("confirmer", e, s)) {
    return <p>Ce lien n&apos;est pas valide ou a été mal copié. Écrivez-nous si besoin.</p>;
  }
  return (
    <div className="space-y-6">
      <p className="text-[16px]">
        {"Un clic pour confirmer que vous souhaitez recevoir la newsletter d'Art Éclat à l'adresse"}{" "}
        <strong>{e}</strong>.
      </p>
      <SignedLinkConfirm
        action={confirmNewsletterAction}
        e={e}
        s={s}
        label="Confirmer mon inscription"
        doneMessage="C'est confirmé : vous recevrez désormais la newsletter d'Art Éclat. Vous pourrez vous désinscrire en un clic depuis chaque lettre."
      />
    </div>
  );
}
