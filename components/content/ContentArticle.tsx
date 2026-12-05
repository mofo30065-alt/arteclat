import Link from "next/link";
import type { ReactNode } from "react";

/** Mise en page commune des pages de contenu et des pages légales : fil d'Ariane, titre, texte. */
export function ContentArticle({
  title,
  section,
  children,
  aside,
}: {
  title: string;
  /** Rubrique du fil d'Ariane (« Informations légales »), sans lien. */
  section?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <article className="mx-auto w-full max-w-[820px] px-4 pb-20 pt-6 sm:px-8">
      <nav aria-label="Fil d'Ariane">
        <ol className="flex flex-wrap gap-x-2 text-[11px] uppercase tracking-[0.08em] text-text-muted">
          <li>
            <Link href="/" className="hover:text-text hover:underline">
              Accueil
            </Link>
          </li>
          {section && (
            <>
              <li aria-hidden="true">/</li>
              <li>{section}</li>
            </>
          )}
          <li aria-hidden="true">/</li>
          <li aria-current="page">{title}</li>
        </ol>
      </nav>
      <h1 className="mt-8 font-heading text-[26px] uppercase leading-tight tracking-[0.06em] md:text-[34px]">
        {title}
      </h1>
      <div className="mt-8">{children}</div>
      {aside && <div className="mt-12 border-t border-border pt-8">{aside}</div>}
    </article>
  );
}

/** Texte riche saisi dans l'admin (nettoyé à l'enregistrement), repères déjà remplacés. */
export function RichHtml({ html, className = "" }: { html: string; className?: string }) {
  return (
    <div
      className={`rich-text content-text text-[16px] leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
