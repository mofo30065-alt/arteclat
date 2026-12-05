"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, type ReactNode } from "react";
import type { ActionState } from "@/lib/admin/form";

export const adminButton =
  "inline-flex h-10 items-center justify-center rounded-[6px] px-4 text-[13px] font-semibold uppercase tracking-[0.06em] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text";
export const primaryButton = `${adminButton} bg-btn-bg text-btn-text`;
export const outlineButton = `${adminButton} border border-text bg-white`;

/**
 * Formulaire de l'administration : action serveur, message de retour annoncé aux lecteurs
 * d'écran, liste des erreurs, redirection après une création.
 */
export function AdminForm({
  action,
  children,
  submitLabel = "Enregistrer",
  confirm,
  variant = "primary",
  className = "space-y-5",
  hidden,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children?: ReactNode;
  submitLabel?: string;
  /** Question posée avant l'envoi (action irréversible ou sensible). */
  confirm?: string;
  variant?: "primary" | "outline";
  className?: string;
  /** Champs cachés (identifiant, opération). */
  hidden?: Record<string, string>;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, {});
  useEffect(() => {
    if (state.ok && state.redirectTo) router.push(state.redirectTo);
  }, [state, router]);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={className}
    >
      {hidden &&
        Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      {state.errors && state.errors.length > 0 && (
        <ul role="alert" className="list-disc space-y-1 pl-5 text-[13px] text-error">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className={variant === "primary" ? primaryButton : outlineButton}
        >
          {pending ? "Enregistrement…" : submitLabel}
        </button>
        <p role="status" className={`text-[13px] ${state.ok ? "text-success" : "text-error"}`}>
          {state.message}
        </p>
      </div>
    </form>
  );
}
