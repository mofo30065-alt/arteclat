"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Turnstile } from "@/components/security/Turnstile";
import { requestOrderLink } from "@/lib/order/customer-actions";

/** Suivi sans compte (spec 12.7) : numéro + e-mail → lien sécurisé envoyé par e-mail. */
export function TrackingForm({ turnstileSiteKey }: { turnstileSiteKey: string | null }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    start(async () => {
      const r = await requestOrderLink(
        { number: String(f.get("number") ?? ""), email: String(f.get("email") ?? "") },
        token,
      );
      setErrors(("errors" in r && r.errors) || {});
      setMessage({ ok: r.ok, text: r.message ?? "" });
      setToken(null);
      setRun((n) => n + 1);
    });
  }

  if (message?.ok) {
    return (
      <p role="status" className="rounded-[6px] border border-border bg-bg-alt p-5 text-[15px]">
        {message.text}
      </p>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-5">
      <Field
        label="Numéro de commande"
        name="number"
        placeholder="AE-26-00123"
        autoComplete="off"
        required
        error={errors.number}
      />
      <Field
        label="Adresse e-mail utilisée pour la commande"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={errors.email}
      />
      {turnstileSiteKey && <Turnstile key={run} siteKey={turnstileSiteKey} onToken={setToken} />}
      <p role="status" className="min-h-5 text-[14px] text-error">
        {message && !message.ok ? message.text : ""}
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Envoi…" : "Recevoir le lien de ma commande"}
      </Button>
    </form>
  );
}
