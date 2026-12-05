"use client";

import { useActionState, type ReactNode } from "react";
import { orderAction, type AdminActionState } from "@/app/bif/(gestion)/commandes/actions";

const button =
  "inline-flex h-10 items-center justify-center rounded-[6px] px-4 text-[13px] font-semibold uppercase tracking-[0.06em] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text";

/** Formulaire d'une action admin sur une commande (spec 16.3), avec son message de retour. */
export function OrderActionForm({
  orderId,
  op,
  label,
  children,
  variant = "primary",
  confirm,
}: {
  orderId: string;
  op: string;
  label: string;
  children?: ReactNode;
  variant?: "primary" | "outline";
  /** Question de confirmation avant l'envoi (actions irréversibles). */
  confirm?: string;
}) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(orderAction, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="space-y-3"
    >
      <input type="hidden" name="order_id" value={orderId} />
      <input type="hidden" name="op" value={op} />
      {children}
      <button
        type="submit"
        disabled={pending}
        className={`${button} ${
          variant === "primary" ? "bg-btn-bg text-btn-text" : "border border-text bg-white"
        }`}
      >
        {pending ? "…" : label}
      </button>
      <p role="status" className={`text-[13px] ${state.ok ? "text-success" : "text-error"}`}>
        {state.message}
      </p>
    </form>
  );
}

export function AdminField({
  label,
  name,
  type = "text",
  defaultValue,
  required,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-[13px] font-semibold">
      {label}
      <input
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        placeholder={placeholder}
        className="h-10 rounded-[6px] border border-border bg-white px-3 text-[14px] font-normal"
      />
    </label>
  );
}
