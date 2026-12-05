import type { Metadata } from "next";
import { Suspense } from "react";
import { unsubscribeNewsletterAction } from "@/app/(site)/newsletter/actions";
import { SignedLinkConfirm } from "@/components/content/SignedLinkConfirm";
import { verifyNewsletterLink } from "@/lib/newsletter";

export const metadata: Metadata = {
  title: "Se désinscrire de la newsletter",
  robots: { index: false, follow: false },
};

/** Lien signé reçu par e-mail (newsletter, double opt-in 14.6). */
export default function NewsletterUnsubscribePage(props: PageProps<"/newsletter/desinscription">) {
  return (
    <div className="mx-auto w-full max-w-[600px] px-4 py-14 sm:px-8">
      <h1 className="mb-6 font-heading text-[24px] uppercase tracking-[0.06em]">
        Se désinscrire de la newsletter
      </h1>
      <Suspense>
        <Content {...props} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: PageProps<"/newsletter/desinscription">) {
  const sp = await searchParams;
  const e = typeof sp.e === "string" ? sp.e.toLowerCase() : "";
  const s = typeof sp.s === "string" ? sp.s : "";
  if (!e || !verifyNewsletterLink("desinscription", e, s)) {
    return <p>Ce lien n&apos;est pas valide ou a été mal copié. Écrivez-nous si besoin.</p>;
  }
  return (
    <div className="space-y-6">
      <p className="text-[16px]">
        {"Vous ne souhaitez plus recevoir la newsletter d'Art Éclat à l'adresse"}{" "}
        <strong>{e}</strong>.
      </p>
      <SignedLinkConfirm
        action={unsubscribeNewsletterAction}
        e={e}
        s={s}
        label="Me désinscrire"
        doneMessage="C'est fait : vous ne recevrez plus la newsletter d'Art Éclat. Les e-mails liés à vos commandes continueront de vous parvenir."
      />
    </div>
  );
}
