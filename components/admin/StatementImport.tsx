"use client";

import { useActionState, useState } from "react";
import {
  analyzeStatement,
  confirmStatementLine,
  type StatementState,
} from "@/app/bif/(gestion)/commandes/releve/actions";
import type { ActionState } from "@/lib/admin/form";
import { outlineButton, primaryButton } from "./AdminForm";

const euros = (c: number) =>
  (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const frDate = (iso: string) => iso.split("-").reverse().join("/");

const MATCH_LABELS = {
  exact: { text: "Référence et montant", cls: "bg-success/15 text-success" },
  reference: { text: "Référence trouvée, montant différent", cls: "bg-warning/15 text-text" },
  amount: { text: "Montant seul : vérifiez le nom", cls: "bg-warning/15 text-text" },
  none: { text: "Aucune commande trouvée", cls: "bg-bg text-text-muted" },
} as const;

type Row = NonNullable<StatementState["proposals"]>[number];

/** Import du relevé : analyse du fichier, puis confirmation de chaque virement d'un clic. */
export function StatementImport() {
  const [state, analyze, pending] = useActionState(analyzeStatement, {} as StatementState);
  const rows = state.proposals ?? [];
  return (
    <div className="space-y-6">
      <form action={analyze} className="space-y-4 rounded-[6px] border border-border bg-white p-5">
        <label htmlFor="releve-file" className="block text-[13px] font-semibold">
          Relevé de compte (fichier CSV exporté depuis votre banque)
        </label>
        <input
          id="releve-file"
          name="file"
          type="file"
          accept=".csv,.txt,text/csv"
          required
          className="block text-[14px]"
        />
        <p className="text-[12px] text-text-muted">
          Rien n&apos;est enregistré à cette étape : le site lit les crédits et propose, pour
          chacun, la commande correspondante. Vous confirmez ensuite chaque virement.
        </p>
        {state.errors && state.errors.length > 0 && (
          <ul role="alert" className="list-disc pl-5 text-[13px] text-error">
            {state.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        {state.message && !state.ok && (
          <p role="alert" className="text-[13px] text-error">
            {state.message}
          </p>
        )}
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Analyse…" : "Analyser le relevé"}
        </button>
      </form>

      {state.ok && (
        <div className="space-y-3">
          <p role="status" className="text-[14px] font-semibold">
            {state.message}
          </p>
          <ul className="space-y-3">
            {rows.map((r) => (
              <ProposalRow key={r.key} row={r} orders={state.orders ?? []} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProposalRow({ row, orders }: { row: Row; orders: { id: string; label: string }[] }) {
  const [state, confirm, pending] = useActionState(confirmStatementLine, {} as ActionState);
  const [orderId, setOrderId] = useState(row.order?.id ?? "");
  const done = row.used || state.ok;
  const m = MATCH_LABELS[row.match];
  const selectId = `cmd-${row.key.slice(0, 12)}`;

  return (
    <li
      className={`rounded-[6px] border bg-white p-4 ${done ? "border-success" : "border-border"}`}
    >
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="font-semibold">{euros(row.line.amountCents)}</span>
        <span className="text-[13px] text-text-muted">reçu le {frDate(row.line.date)}</span>
        <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${m.cls}`}>
          {m.text}
        </span>
      </div>
      <p className="mt-1 break-words text-[13px]">{row.line.label}</p>

      {done ? (
        <p role="status" className="mt-2 text-[13px] font-semibold text-success">
          {row.used ? "Déjà enregistré." : state.message}
        </p>
      ) : (
        <form action={confirm} className="mt-3 flex flex-wrap items-end gap-3">
          <input type="hidden" name="date" value={row.line.date} />
          <input type="hidden" name="amount_cents" value={row.line.amountCents} />
          <input type="hidden" name="label" value={row.line.label} />
          <input type="hidden" name="occurrence" value={row.line.occurrence} />
          <label htmlFor={selectId} className="flex flex-col gap-1 text-[12px] font-semibold">
            Commande
            <select
              id={selectId}
              name="order_id"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              className="h-10 max-w-[28rem] rounded-[6px] border border-border bg-white px-2 text-[13px] font-normal"
            >
              <option value="">Ne pas rapprocher</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={pending || !orderId}
            className={row.match === "exact" ? primaryButton : outlineButton}
            onClick={(e) => {
              if (
                row.match !== "exact" &&
                !window.confirm(
                  "Ce rapprochement n'est pas certain. Enregistrer ce paiement sur la commande choisie ?",
                )
              ) {
                e.preventDefault();
              }
            }}
          >
            {pending ? "Enregistrement…" : "Confirmer le paiement"}
          </button>
          {state.message && !state.ok && (
            <p role="alert" className="w-full text-[13px] text-error">
              {state.message}
            </p>
          )}
        </form>
      )}
    </li>
  );
}
