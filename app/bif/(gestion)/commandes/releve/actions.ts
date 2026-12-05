"use server";

import { createHash } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import type { ActionState } from "@/lib/admin/form";
import { adminSession, FORBIDDEN } from "@/lib/admin/guard";
import {
  lineFingerprint,
  matchStatement,
  parseStatement,
  type Proposal,
} from "@/lib/admin/statement";
import { sendPurchaseIfPaid } from "@/lib/analytics/measurement";
import { processOutbox } from "@/lib/email/outbox";

export type StatementState = ActionState & {
  proposals?: (Proposal & { key: string; used: boolean })[];
  /** Commandes en attente, pour choisir à la main quand rien n'est proposé. */
  orders?: { id: string; label: string }[];
};

const lineKey = (fingerprint: string) => createHash("sha256").update(fingerprint).digest("hex");

/** Décode le fichier : UTF-8, sinon Windows-1252 (exports des banques françaises). */
function decode(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

/** Lit le relevé et propose un rapprochement. N'enregistre rien. */
export async function analyzeStatement(
  _prev: StatementState,
  fd: FormData,
): Promise<StatementState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const file = fd.get("file");
  let text = String(fd.get("text") ?? "");
  if (file instanceof File && file.size > 0) {
    if (file.size > 2_000_000)
      return {
        ok: false,
        errors: ["Fichier trop volumineux (2 Mo au plus) : exportez une période plus courte."],
      };
    text = decode(await file.arrayBuffer());
  }
  if (!text.trim())
    return { ok: false, errors: ["Choisissez le fichier CSV exporté depuis votre banque."] };

  const { lines, error } = parseStatement(text);
  if (error) return { ok: false, errors: [error] };
  if (lines.length === 0) return { ok: false, errors: ["Aucun crédit trouvé dans ce relevé."] };

  const { supabase } = session;
  const { data: orders, error: dbError } = await supabase
    .from("orders")
    .select(
      "id, number, payment_reference, total_cents, amount_received_cents, first_name, last_name",
    )
    .in("status", ["pending_payment", "payment_partial"]);
  if (dbError) return { ok: false, message: "Lecture des commandes impossible. Réessayez." };

  const proposals = matchStatement(
    lines,
    orders.map((o) => ({ ...o, name: [o.first_name, o.last_name].filter(Boolean).join(" ") })),
  ).map((p) => ({ ...p, key: lineKey(lineFingerprint(p.line)), used: false }));

  const { data: used } = await supabase
    .from("payments")
    .select("statement_line")
    .in(
      "statement_line",
      proposals.map((p) => p.key),
    );
  const usedKeys = new Set((used ?? []).map((u) => u.statement_line));
  for (const p of proposals) p.used = usedKeys.has(p.key);

  const found = proposals.filter((p) => p.order && !p.used).length;
  const euros = (c: number) =>
    (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  return {
    ok: true,
    proposals,
    orders: orders.map((o) => ({
      id: o.id,
      label: `${o.number} · ${[o.first_name, o.last_name].filter(Boolean).join(" ")} · reste ${euros(o.total_cents - o.amount_received_cents)}`,
    })),
    message: `${lines.length} crédit${lines.length > 1 ? "s" : ""} lu${lines.length > 1 ? "s" : ""}, ${found} rapprochement${found > 1 ? "s" : ""} proposé${found > 1 ? "s" : ""}.`,
  };
}

const CONFIRM_ERRORS: Record<string, string> = {
  line_already_used: "Ce virement a déjà été enregistré.",
  order_not_awaiting_payment: "Cette commande n'attend plus de paiement.",
  invalid_amount: "Montant invalide.",
  invalid_date: "Date invalide (pas de date future).",
};

/** Enregistre un virement du relevé sur la commande choisie (une ligne ne sert qu'une fois). */
export async function confirmStatementLine(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const s = (k: string) => String(fd.get(k) ?? "");
  const line = {
    date: s("date"),
    amountCents: Number(s("amount_cents")),
    label: s("label"),
    occurrence: Number(s("occurrence")) || 1,
  };
  const orderId = s("order_id");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(line.date) ||
    !Number.isInteger(line.amountCents) ||
    line.amountCents <= 0 ||
    !orderId
  ) {
    return { ok: false, message: "Ligne de relevé invalide : relancez l'analyse." };
  }
  const { error } = await session.supabase.rpc("confirm_statement_payment", {
    p_order_id: orderId,
    p_amount_cents: line.amountCents,
    p_received_on: line.date,
    p_line_key: lineKey(lineFingerprint(line)),
    p_label: line.label.slice(0, 400),
  });
  if (error) {
    const code = Object.keys(CONFIRM_ERRORS).find((k) => error.message.includes(k));
    if (!code) console.error("Admin, relevé :", error.message);
    return {
      ok: false,
      message: code ? CONFIRM_ERRORS[code]! : "L'enregistrement a échoué. Réessayez.",
    };
  }
  updateTag("artworks");
  after(async () => {
    try {
      await processOutbox({ orderId });
      await sendPurchaseIfPaid(orderId);
    } catch (e) {
      console.error("E-mails après relevé :", e);
    }
  });
  refresh();
  return { ok: true, message: "Paiement enregistré. Le client est prévenu par e-mail." };
}
