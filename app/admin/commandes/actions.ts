"use server";

import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import { getAdmin } from "@/lib/auth";
import { sendPurchaseIfPaid } from "@/lib/analytics/measurement";
import { processOutbox } from "@/lib/email/outbox";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Actions de l'administrateur sur une commande (spec 12.8, 12.9, 16.3). Appelées avec la session
 * de l'admin : chaque fonction SQL revérifie le rôle (D10). Les e-mails partent juste après.
 */

export type AdminActionState = { ok?: boolean; message?: string };

const ERRORS: Record<string, string> = {
  forbidden: "Action réservée à l'administrateur.",
  order_not_found: "Commande introuvable.",
  order_not_awaiting_payment: "Cette commande n'attend plus de paiement.",
  order_not_cancellable: "Seule une commande non payée peut être annulée.",
  invalid_status: "Cette action n'est pas possible au statut actuel de la commande.",
  invalid_amount: "Montant invalide.",
  invalid_days: "Indiquez un nombre de jours entre 1 et 30.",
  invalid_date: "Date invalide (pas de date future).",
  missing_tracking: "Indiquez le transporteur et le numéro de suivi.",
  invalid_tracking_url: "Le lien de suivi doit commencer par https://.",
  nothing_received: "Aucun paiement reçu : rien à rembourser.",
  refund_exceeds_received: "Le remboursement dépasse les sommes reçues.",
  artwork_unavailable: "Une œuvre de la commande n'est plus disponible : réactivation impossible.",
  invalid_gift_card: "Le solde de la carte cadeau ne permet pas la réactivation.",
  invalid_note: "Note vide ou trop longue.",
};

/** « 1 350,50 » ou « 1350.5 » → centimes. */
function parseEuros(raw: string): number | null {
  const clean = raw.replace(/[\s  €]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

export async function orderAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  if (!(await getAdmin())) return { ok: false, message: ERRORS.forbidden };
  const supabase = await createClient();
  const id = String(formData.get("order_id") ?? "");
  const op = String(formData.get("op") ?? "");
  const text = (k: string) => String(formData.get(k) ?? "").trim();
  let done = "";
  let releasesArtworks = false;
  let error: { message: string } | null = null;

  switch (op) {
    case "confirm_payment": {
      const amount = parseEuros(text("amount"));
      if (!amount) return { ok: false, message: ERRORS.invalid_amount };
      ({ error } = await supabase.rpc("confirm_payment", {
        p_order_id: id,
        p_amount_cents: amount,
        p_received_on:
          text("received_on") ||
          new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()),
        p_transfer_type: text("transfer_type") === "instantane" ? "instantane" : "classique",
        p_note: text("note") || undefined,
      }));
      releasesArtworks = true;
      done = "Paiement enregistré. Le client est prévenu par e-mail.";
      break;
    }
    case "extend":
      ({ error } = await supabase.rpc("extend_reservation", {
        p_order_id: id,
        p_days: Number(text("days")),
      }));
      done = "Réservation prolongée. Le client est prévenu par e-mail.";
      break;
    case "remind":
      ({ error } = await supabase.rpc("send_payment_reminder", { p_order_id: id }));
      done = "Rappel envoyé au client.";
      break;
    case "cancel":
      ({ error } = await supabase.rpc("cancel_order", {
        p_order_id: id,
        p_reason: text("reason") || "admin",
      }));
      releasesArtworks = true;
      done = "Commande annulée, œuvre remise en vente. Le client est prévenu par e-mail.";
      break;
    case "preparing":
      ({ error } = await supabase.rpc("mark_order_preparing", { p_order_id: id }));
      done = "Commande passée en préparation.";
      break;
    case "ship":
      ({ error } = await supabase.rpc("ship_order", {
        p_order_id: id,
        p_carrier: text("carrier"),
        p_tracking_number: text("tracking_number"),
        p_tracking_url: text("tracking_url") || undefined,
      }));
      done = "Expédition enregistrée. Le client reçoit le numéro de suivi.";
      break;
    case "delivered":
      ({ error } = await supabase.rpc("mark_order_delivered", {
        p_order_id: id,
        p_delivered_on: text("delivered_on") || undefined,
      }));
      done = "Commande marquée livrée.";
      break;
    case "refund": {
      const amount = parseEuros(text("amount"));
      if (!amount) return { ok: false, message: ERRORS.invalid_amount };
      ({ error } = await supabase.rpc("refund_order", {
        p_order_id: id,
        p_amount_cents: amount,
        p_refunded_on: text("refunded_on") || undefined,
        p_restock: formData.get("restock") === "on",
        p_note: text("note") || undefined,
      }));
      releasesArtworks = formData.get("restock") === "on";
      done = "Remboursement enregistré. Le client est prévenu par e-mail.";
      break;
    }
    case "reactivate":
      ({ error } = await supabase.rpc("reactivate_order", { p_order_id: id }));
      releasesArtworks = true;
      done = "Commande réactivée : vous pouvez maintenant confirmer le paiement.";
      break;
    case "note":
      ({ error } = await supabase.rpc("add_order_note", { p_order_id: id, p_body: text("body") }));
      done = "Note ajoutée.";
      break;
    default:
      return { ok: false, message: "Action inconnue." };
  }

  if (error) {
    const code = Object.keys(ERRORS).find((k) => error!.message.includes(k));
    if (!code) console.error(`Admin, action ${op} :`, error.message);
    return { ok: false, message: code ? ERRORS[code]! : "L'action a échoué. Réessayez." };
  }

  if (releasesArtworks) {
    const { data } = await createAdminClient()
      .from("order_items")
      .select("artworks ( slug )")
      .eq("order_id", id);
    updateTag("artworks");
    for (const r of data ?? []) if (r.artworks?.slug) updateTag(`artwork:${r.artworks.slug}`);
  }
  after(async () => {
    try {
      await processOutbox({ orderId: id });
      await sendPurchaseIfPaid(id);
      await processOutbox({ limit: 20 }); // alertes « de nouveau disponible » (sans commande)
    } catch (e) {
      console.error("E-mails différés :", e);
    }
  });
  refresh();
  return { ok: true, message: done };
}
