"use client";

import { useActionState } from "react";
import type { LinkActionState } from "@/app/(site)/newsletter/actions";
import { Button } from "@/components/ui/Button";

/**
 * Bouton de confirmation d'un lien signé reçu par e-mail. L'action passe par un clic (POST) :
 * un lien ouvert automatiquement par un antivirus ou une messagerie ne déclenche rien.
 */
export function SignedLinkConfirm({
  action,
  e,
  s,
  label,
  doneMessage,
}: {
  action: (prev: LinkActionState, fd: FormData) => Promise<LinkActionState>;
  e: string;
  s: string;
  label: string;
  doneMessage: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  if (state.done) {
    return (
      <p role="status" className="text-[16px]">
        {doneMessage}
      </p>
    );
  }
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="e" value={e} />
      <input type="hidden" name="s" value={s} />
      <Button type="submit" disabled={pending}>
        {pending ? "Un instant…" : label}
      </Button>
      <p role="status" className="text-error">
        {state.error}
      </p>
    </form>
  );
}
