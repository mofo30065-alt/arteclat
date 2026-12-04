"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Turnstile } from "@/components/security/Turnstile";
import { Field } from "@/components/ui/Field";
import { submitWithdrawal, type WithdrawalResult } from "@/lib/order/customer-actions";

type Prefill = { number: string; first_name: string; last_name: string; email: string };

/**
 * Fonction de rétractation en ligne (spec 14.3) : identité, commande, e-mail de l'accusé,
 * IBAN facultatif, puis bouton distinct « Confirmer la rétractation ». L'accusé (date et heure)
 * s'affiche aussitôt et part par e-mail.
 */
export function WithdrawalForm({
  prefill,
  turnstileSiteKey,
}: {
  prefill: Prefill;
  turnstileSiteKey: string | null;
}) {
  const [result, setResult] = useState<WithdrawalResult | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [pending, start] = useTransition();
  const doneRef = useRef<HTMLDivElement>(null);
  const errors = result && !result.ok ? (result.errors ?? {}) : {};

  useEffect(() => {
    if (result?.ok) doneRef.current?.focus();
  }, [result]);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const input = Object.fromEntries(
      ["first_name", "last_name", "number", "email", "iban"].map((k) => [
        k,
        String(f.get(k) ?? ""),
      ]),
    );
    start(async () => {
      const r = await submitWithdrawal(input, token);
      setResult(r);
      setToken(null);
      setRun((n) => n + 1);
    });
  }

  if (result?.ok) {
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        role="status"
        className="space-y-4 rounded-[8px] border-2 border-text bg-white p-6 text-[15px] outline-none"
      >
        <h2 className="font-heading text-xl uppercase tracking-[0.06em]">
          Rétractation enregistrée
        </h2>
        <p>
          Votre rétractation pour la commande <strong>{result.orderNumber}</strong> a été reçue le{" "}
          <strong>{result.sentAt}</strong> (heure de Paris).
        </p>
        <blockquote className="border-l-4 border-border pl-4 italic">
          « {result.declaration} »
        </blockquote>
        <p>
          Un accusé de réception reprenant votre déclaration, sa date et son heure vient d&apos;être
          envoyé à <strong>{result.email}</strong>.
        </p>
        <p>
          {result.cancelled
            ? "Votre commande n'était pas encore payée : elle est annulée et vous n'avez rien à payer."
            : "Nous revenons vers vous pour le retour de l'œuvre. Toutes les sommes versées, livraison comprise, vous sont remboursées au plus tard 14 jours après aujourd'hui."}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Prénom"
          name="first_name"
          autoComplete="given-name"
          defaultValue={prefill.first_name}
          required
          error={errors.first_name}
        />
        <Field
          label="Nom"
          name="last_name"
          autoComplete="family-name"
          defaultValue={prefill.last_name}
          required
          error={errors.last_name}
        />
      </div>
      <Field
        label="Numéro de la commande concernée"
        name="number"
        placeholder="AE-26-00123"
        autoComplete="off"
        defaultValue={prefill.number}
        required
        error={errors.number}
      />
      <Field
        label="Adresse e-mail où recevoir l'accusé de réception"
        hint="La même que celle de votre commande."
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={prefill.email}
        required
        error={errors.email}
      />
      <Field
        label="IBAN pour le remboursement (facultatif)"
        hint="Pour vous rembourser plus vite. Sinon, nous vous le demanderons."
        name="iban"
        autoComplete="off"
        spellCheck={false}
        error={errors.iban}
      />
      {turnstileSiteKey && <Turnstile key={run} siteKey={turnstileSiteKey} onToken={setToken} />}
      <p role="alert" className="min-h-5 text-[14px] text-error">
        {result && !result.ok ? result.message : ""}
      </p>
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="flex min-h-14 w-full items-center justify-center rounded-[6px] bg-btn-bg px-6 text-[14px] font-semibold uppercase tracking-[0.1em] text-btn-text disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text sm:w-auto"
      >
        {pending ? "Envoi…" : "Confirmer la rétractation"}
      </button>
    </form>
  );
}
