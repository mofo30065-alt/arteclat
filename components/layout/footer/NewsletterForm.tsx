"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { subscribeNewsletter, type NewsletterState } from "@/app/(site)/newsletter-actions";

/** Formulaire newsletter du pied de page (spec 7.6) : case de consentement non pré-cochée. */
export function NewsletterForm() {
  const [state, action, pending] = useActionState<NewsletterState, FormData>(subscribeNewsletter, {
    status: "idle",
  });
  const id = useId();

  if (state.status === "success") {
    return (
      <p role="status" className="text-[14px]">
        Merci ! Pour finaliser votre inscription, cliquez sur le lien que nous venons de vous
        envoyer par e-mail.
      </p>
    );
  }

  const error = state.status === "error" ? state.message : null;

  return (
    <form action={action} noValidate className="space-y-3">
      <label htmlFor={`${id}-email`} className="sr-only">
        Adresse e-mail
      </label>
      <input
        id={`${id}-email`}
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="Votre adresse e-mail"
        defaultValue={state.status === "error" ? state.email : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="h-12 w-full max-w-xs rounded-[6px] border border-border bg-bg-alt px-4 text-[15px] outline-none focus-visible:border-text focus-visible:ring-1 focus-visible:ring-text"
      />
      {/* Champ piège pour les robots, invisible et hors navigation clavier. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-px w-px opacity-0"
      />
      <label className="flex max-w-xs items-start gap-2 text-[13px] leading-snug text-text-muted">
        <input type="checkbox" name="consent" className="mt-0.5 size-4 shrink-0 accent-text" />
        <span>
          J&apos;accepte de recevoir la newsletter d&apos;Art Éclat. Désinscription en un clic.{" "}
          <Link href="/legal/confidentialite" className="underline">
            Confidentialité
          </Link>
        </span>
      </label>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-12 items-center rounded-[6px] bg-btn-bg px-8 text-[13px] font-semibold uppercase tracking-[0.1em] text-btn-text transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:opacity-60"
      >
        {pending ? "Envoi…" : "S'inscrire"}
      </button>
    </form>
  );
}
