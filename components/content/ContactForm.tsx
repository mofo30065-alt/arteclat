"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { Turnstile } from "@/components/security/Turnstile";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { sendContactMessage } from "@/lib/contact/actions";
import { CONTACT_TOPICS } from "@/lib/contact/schema";

const control =
  "w-full rounded-[6px] border bg-bg-alt px-4 text-[15px] outline-none transition-colors focus-visible:border-text focus-visible:ring-1 focus-visible:ring-text";

/** Formulaire de contact (11.5) : erreurs liées aux champs, anti-robot invisible. */
export function ContactForm({
  turnstileSiteKey,
  defaultOrder,
}: {
  turnstileSiteKey: string | null;
  defaultOrder?: string;
}) {
  const id = useId();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) ?? "");
    start(async () => {
      const r = await sendContactMessage(
        {
          name: str("name"),
          email: str("email"),
          phone: str("phone"),
          topic: str("topic") as (typeof CONTACT_TOPICS)[number],
          order_number: str("order_number"),
          message: str("message"),
          website: str("website"),
        },
        token,
      );
      setErrors((!r.ok && r.errors) || {});
      setMessage({ ok: r.ok, text: r.message });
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

  const described = (name: string) => (errors[name] ? `${id}-${name}-error` : undefined);
  const errorText = (name: string) =>
    errors[name] && (
      <p id={`${id}-${name}-error`} className="text-[13px] text-error">
        {errors[name]}
      </p>
    );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nom" name="name" autoComplete="name" required error={errors.name} />
        <Field
          label="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          error={errors.email}
        />
        <Field
          label="Téléphone (facultatif)"
          name="phone"
          type="tel"
          autoComplete="tel"
          error={errors.phone}
        />
        <Field
          label="Numéro de commande (facultatif)"
          name="order_number"
          placeholder="AE-26-00123"
          defaultValue={defaultOrder}
          autoComplete="off"
          error={errors.order_number}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-topic`} className="text-sm font-semibold">
          Sujet
        </label>
        <select
          id={`${id}-topic`}
          name="topic"
          defaultValue={defaultOrder ? "Une commande" : CONTACT_TOPICS[0]}
          aria-invalid={errors.topic ? true : undefined}
          aria-describedby={described("topic")}
          className={`${control} h-12 ${errors.topic ? "border-error" : "border-border"}`}
        >
          {CONTACT_TOPICS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        {errorText("topic")}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-message`} className="text-sm font-semibold">
          Votre message
        </label>
        <textarea
          id={`${id}-message`}
          name="message"
          rows={7}
          required
          maxLength={4000}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={described("message")}
          className={`${control} py-3 ${errors.message ? "border-error" : "border-border"}`}
        />
        {errorText("message")}
      </div>
      {/* Champ piège pour les robots, invisible et hors navigation clavier. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-px w-px opacity-0"
      />
      <p className="text-[13px] text-text-muted">
        Vos coordonnées servent uniquement à vous répondre.{" "}
        <Link href="/legal/confidentialite" className="underline">
          Confidentialité
        </Link>
      </p>
      {turnstileSiteKey && <Turnstile key={run} siteKey={turnstileSiteKey} onToken={setToken} />}
      <p role="status" className="min-h-5 text-[14px] text-error">
        {message && !message.ok ? message.text : ""}
      </p>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Envoi…" : "Envoyer mon message"}
        </Button>
      </div>
    </form>
  );
}
