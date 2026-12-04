import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MagicLinkForm } from "@/components/account/MagicLinkForm";

export const metadata: Metadata = {
  title: "Mon espace",
  robots: { index: false, follow: false },
};

/** Connexion à l'espace client (spec 15) : lien magique par défaut. */
export default function AccountSignInPage(props: PageProps<"/compte/connexion">) {
  return (
    <div className="mx-auto w-full max-w-[520px] px-4 py-12 sm:py-16">
      <h1 className="font-heading text-[24px] uppercase tracking-[0.06em] md:text-[28px]">
        Mon espace Art Éclat
      </h1>
      <p className="mt-4 mb-8 text-[16px] leading-relaxed">
        Suivez vos commandes, téléchargez vos factures et vos certificats d&apos;authenticité. Pas
        de mot de passe à retenir : nous vous envoyons un lien de connexion par e-mail.
      </p>
      <Suspense>
        <Notice {...props} />
      </Suspense>
      <Suspense>
        <Form {...props} />
      </Suspense>
      <p className="mt-10 text-[14px] text-text-muted">
        Vous préférez un mot de passe ?{" "}
        <Link href="/connexion" className="text-text underline underline-offset-4">
          Connexion par mot de passe
        </Link>
        . Commande passée sans compte ?{" "}
        <Link href="/commande/suivi" className="text-text underline underline-offset-4">
          Suivre ma commande
        </Link>
        .
      </p>
    </div>
  );
}

async function Notice({ searchParams }: PageProps<"/compte/connexion">) {
  const sp = await searchParams;
  if (sp.lien !== "expire") return null;
  return (
    <p
      role="alert"
      className="mb-6 rounded-[6px] border border-error/40 bg-error/5 p-4 text-[15px]"
    >
      Ce lien de connexion a expiré ou a déjà servi. Demandez-en un nouveau ci-dessous.
    </p>
  );
}

async function Form({ searchParams }: PageProps<"/compte/connexion">) {
  const sp = await searchParams;
  return (
    <MagicLinkForm
      next={typeof sp.suite === "string" ? sp.suite : undefined}
      turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null}
    />
  );
}
