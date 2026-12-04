"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  followArtist,
  requestAvailabilityAlert,
  type AlertState,
} from "@/app/(site)/oeuvres/actions";
import { rememberFollow, useLocalList } from "@/lib/catalog/local-lists";

const IDLE: AlertState = { status: "idle" };

const input =
  "h-11 min-w-0 flex-1 rounded-[6px] border border-border bg-bg-alt px-3 text-[15px] outline-none focus-visible:border-text focus-visible:ring-1 focus-visible:ring-text";
const submit =
  "h-11 shrink-0 rounded-[6px] bg-btn-bg px-5 text-[12px] font-semibold uppercase tracking-[0.1em] text-btn-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:opacity-60";

/** Champ e-mail + champ piège, commun aux deux formulaires. */
function EmailFields({
  id,
  state,
  pending,
  cta,
}: {
  id: string;
  state: AlertState;
  pending: boolean;
  cta: string;
}) {
  const error = state.status === "error" ? state.message : null;
  return (
    <>
      <div className="flex gap-2">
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
          className={input}
        />
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-[9999px] h-px w-px opacity-0"
        />
        <button type="submit" disabled={pending} className={submit}>
          {pending ? "Envoi…" : cta}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-[13px] text-error">
          {error}
        </p>
      )}
    </>
  );
}

/** « Être prévenu si elle se libère » (œuvre réservée, 10.1 point 6). */
export function AvailabilityAlertForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(requestAvailabilityAlert, IDLE);
  const id = useId();
  if (state.status === "success") {
    return (
      <p role="status" className="mt-3 text-[14px]">
        C&apos;est noté : nous vous écrirons à {state.email} si l&apos;œuvre revient en vente.
      </p>
    );
  }
  return (
    <form action={action} noValidate className="mt-3">
      <p className="mb-2 text-[14px]">Être prévenu si elle se libère :</p>
      <input type="hidden" name="slug" value={slug} />
      <EmailFields id={id} state={state} pending={pending} cta="Me prévenir" />
    </form>
  );
}

/**
 * Bouton contour « Suivre » à côté du nom de l'artiste (10.1, point 1) : ouvre un petit formulaire
 * qui demande l'adresse e-mail (pas de compte nécessaire).
 */
export function FollowArtistButton({
  slug,
  artistSlug,
  artistName,
}: {
  slug: string;
  artistSlug: string;
  artistName: string;
}) {
  const follows = useLocalList("follows");
  const following = follows.includes(artistSlug);
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(followArtist, IDLE);
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "success") rememberFollow(artistSlug);
  }, [state, artistSlug]);

  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLInputElement>("input[type=email]")?.focus();
  }, [open]);

  if (following && !open) {
    return (
      <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-[12px] text-text-muted">
        <IconBell /> Suivi
      </span>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-text px-3 text-[12px] hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      >
        <IconBell /> Suivre
        <span className="sr-only">{artistName}</span>
      </button>
      {open && (
        <div
          id={`${id}-panel`}
          ref={panel}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus();
            }
          }}
          className="absolute left-0 top-full z-20 mt-2 w-[min(90vw,380px)] rounded-[8px] border border-border bg-bg-alt p-4 shadow-[0_10px_30px_rgb(0_0_0/0.12)]"
        >
          {state.status === "success" ? (
            <p role="status" className="text-[14px]">
              Merci ! Nous vous écrirons à {state.email} quand {artistName} publiera une nouvelle
              œuvre.
            </p>
          ) : (
            <form action={action} noValidate>
              <p className="mb-3 text-[14px]">
                Recevez un e-mail quand <strong>{artistName}</strong> publie une nouvelle œuvre.
                Désinscription en un clic.
              </p>
              <input type="hidden" name="slug" value={slug} />
              <EmailFields id={id} state={state} pending={pending} cta="Suivre" />
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function IconBell() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}
