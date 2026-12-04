import Link from "next/link";

const button =
  "inline-flex h-12 items-center rounded-[6px] px-8 text-[13px] font-semibold uppercase tracking-[0.1em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text";

/** Contenu de la page « introuvable » (404), commun aux pages du site et aux adresses inconnues. */
export function NotFoundContent() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-24 text-center">
      <p className="text-[12px] uppercase tracking-[0.12em] text-text-muted">Erreur 404</p>
      <h1 className="font-heading text-[22px] uppercase tracking-[0.06em] md:text-[26px]">
        Page introuvable
      </h1>
      <p className="max-w-prose text-text-muted">
        Cette page n&apos;existe pas ou plus. L&apos;œuvre ou la collection que vous cherchez a
        peut-être été déplacée.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Link
          href="/collections/toutes-les-oeuvres"
          className={`${button} bg-btn-bg text-btn-text`}
        >
          Voir toutes les œuvres
        </Link>
        <Link href="/" className={`${button} border border-text`}>
          Retour à l&apos;accueil
        </Link>
      </div>
    </div>
  );
}
