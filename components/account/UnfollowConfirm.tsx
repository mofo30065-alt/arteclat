"use client";

import { useActionState } from "react";
import { confirmUnfollow } from "@/app/(site)/artistes-suivis/desinscription/actions";
import { Button } from "@/components/ui/Button";

/** Bouton de confirmation (POST) : un lien ouvert par un antivirus ne désabonne personne. */
export function UnfollowConfirm({
  e,
  a,
  s,
  artist,
}: {
  e: string;
  a: string;
  s: string;
  artist: string;
}) {
  const [state, action, pending] = useActionState(confirmUnfollow, {});
  if (state.done) {
    return (
      <p role="status" className="text-[16px]">
        C&apos;est fait : vous ne recevrez plus d&apos;e-mail au sujet de {artist}.
      </p>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="e" value={e} />
      <input type="hidden" name="a" value={a} />
      <input type="hidden" name="s" value={s} />
      <Button type="submit" disabled={pending}>
        {pending ? "Un instant…" : `Ne plus suivre ${artist}`}
      </Button>
      <p role="status" className="text-error">
        {state.error}
      </p>
    </form>
  );
}
