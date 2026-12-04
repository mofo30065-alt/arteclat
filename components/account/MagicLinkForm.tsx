"use client";

import { useState, useTransition } from "react";
import { requestMagicLink } from "@/app/(site)/compte/actions";
import { Turnstile } from "@/components/security/Turnstile";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

/** Connexion à l'espace client par lien magique (spec 15), sans mot de passe. */
export function MagicLinkForm({
  next,
  turnstileSiteKey,
}: {
  next?: string;
  turnstileSiteKey: string | null;
}) {
  const [state, setState] = useState<{ ok?: boolean; message?: string; error?: string }>({});
  const [token, setToken] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    start(async () => {
      const r = await requestMagicLink({ email, next }, token);
      setState({ ok: r.ok, message: r.message, error: r.errors?.email });
      setToken(null);
      setRun((n) => n + 1);
    });
  }

  if (state.ok) {
    return (
      <p role="status" className="rounded-[6px] border border-border bg-bg-alt p-5 text-[15px]">
        {state.message}
      </p>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Field
        label="Adresse e-mail"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={state.error}
        hint="Celle utilisée pour vos commandes : elles s'afficheront automatiquement."
      />
      {turnstileSiteKey && <Turnstile key={run} siteKey={turnstileSiteKey} onToken={setToken} />}
      <p role="status" className="min-h-5 text-[14px] text-error">
        {state.ok === false ? state.message : ""}
      </p>
      <Button type="submit" fullWidth disabled={pending}>
        {pending ? "Envoi…" : "Recevoir mon lien de connexion"}
      </Button>
    </form>
  );
}
