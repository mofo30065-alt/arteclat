"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { processOutbox } from "@/lib/email/outbox";
import { sendMagicLink } from "@/lib/auth/magic-link";
import { allowRequest, clientIp, verifyTurnstile } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "./transfer";
import { loadOrderWithToken } from "./server";
import { ORDER_NUMBER } from "./token";

/**
 * Actions du client sur sa commande (spec 12.7, 12.9, 14.3, 15), sans compte ou connecté.
 * Toutes passent par la clé secrète après vérification : jeton de la commande, session du
 * propriétaire, ou numéro + e-mail (avec limitation de débit et anti-robot).
 */

export type ActionResult = { ok: true; message?: string } | { ok: false; message: string };

const GENERIC = "L'opération n'a pas pu aboutir. Réessayez dans un instant ou contactez-nous.";

function sendQueued(orderId: string) {
  after(async () => {
    try {
      await processOutbox({ orderId });
    } catch (e) {
      console.error("E-mails de la commande différés :", e);
    }
  });
}

async function refreshArtworks(orderId: string) {
  const { data } = await createAdminClient()
    .from("order_items")
    .select("artworks ( slug )")
    .eq("order_id", orderId);
  updateTag("artworks");
  for (const r of data ?? []) if (r.artworks?.slug) updateTag(`artwork:${r.artworks.slug}`);
}

/** Commande accessible par le jeton du lien, ou par la session de son propriétaire. */
async function orderForCaller(number: string, token: string | null) {
  if (token) {
    const loaded = await loadOrderWithToken(number, token);
    if (loaded) return loaded.order;
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid || !ORDER_NUMBER.test(number)) return null;
  const { data } = await createAdminClient()
    .from("orders")
    .select("id, number, status, email, user_id")
    .eq("number", number)
    .eq("user_id", uid)
    .maybeSingle();
  return data;
}

// ---------------------------------------------------------------------------
// Annulation d'une commande non payée (12.9) : libération immédiate de l'œuvre.
// ---------------------------------------------------------------------------
export async function cancelMyOrder(number: string, token: string | null): Promise<ActionResult> {
  const order = await orderForCaller(String(number ?? ""), token ? String(token) : null);
  if (!order) return { ok: false, message: "Commande introuvable." };
  if (!["pending_payment", "payment_partial"].includes(order.status)) {
    return {
      ok: false,
      message:
        "Cette commande ne peut plus être annulée en ligne. Pour une commande payée, utilisez « Renoncer au contrat ici ».",
    };
  }
  const { error } = await createAdminClient().rpc("cancel_order", {
    p_order_id: order.id,
    p_reason: "customer",
  });
  if (error) {
    console.error("Annulation client impossible :", error.message);
    return { ok: false, message: GENERIC };
  }
  await refreshArtworks(order.id);
  sendQueued(order.id);
  return { ok: true, message: "Votre commande est annulée. Vous n'avez rien à payer." };
}

// ---------------------------------------------------------------------------
// Suivi sans compte (12.7) : numéro + e-mail → lien sécurisé par e-mail. Réponse identique que
// la commande existe ou non (pas d'énumération).
// ---------------------------------------------------------------------------
const trackingSchema = z.object({
  number: z.string().trim().toUpperCase().regex(ORDER_NUMBER, "Le numéro ressemble à AE-26-00123."),
  email: z.email("Adresse e-mail invalide.").trim().toLowerCase(),
});

export async function requestOrderLink(
  input: { number: string; email: string },
  turnstileToken: string | null,
): Promise<ActionResult & { errors?: Record<string, string> }> {
  const parsed = trackingSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, message: "Certains champs sont à corriger.", errors };
  }
  const ip = await clientIp();
  if (!(await allowRequest("suivi", ip, 5, 600))) {
    return {
      ok: false,
      message: "Trop de demandes. Patientez quelques minutes avant de réessayer.",
    };
  }
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return { ok: false, message: "La vérification anti-robot a échoué. Rechargez la page." };
  }
  const db = createAdminClient();
  const { data: order } = await db
    .from("orders")
    .select("id, email")
    .eq("number", parsed.data.number)
    .ilike("email", parsed.data.email)
    .maybeSingle();
  if (order) {
    // Un envoi par commande et par quart d'heure au plus.
    const slot = Math.floor(Date.now() / 900_000);
    await db.from("email_outbox").upsert(
      {
        template: "order_link",
        to_email: order.email,
        order_id: order.id,
        dedupe_key: `order_link:${order.id}:${slot}`,
      },
      { onConflict: "dedupe_key", ignoreDuplicates: true },
    );
    sendQueued(order.id);
  }
  return {
    ok: true,
    message:
      "Si une commande correspond à ces informations, vous allez recevoir dans quelques minutes un e-mail avec un lien sécurisé vers votre commande.",
  };
}

// ---------------------------------------------------------------------------
// Fonction de rétractation en ligne (14.3)
// ---------------------------------------------------------------------------
const withdrawalSchema = z.object({
  first_name: z.string().trim().min(1, "Indiquez votre prénom.").max(100),
  last_name: z.string().trim().min(1, "Indiquez votre nom.").max(100),
  number: z
    .string()
    .trim()
    .toUpperCase()
    .regex(ORDER_NUMBER, "Le numéro de commande ressemble à AE-26-00123."),
  email: z.email("Adresse e-mail invalide.").trim().toLowerCase(),
  iban: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s/g, "").toUpperCase())
    .refine((v) => v === "" || /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v), "IBAN invalide.")
    .optional(),
});

export type WithdrawalResult =
  | {
      ok: true;
      orderNumber: string;
      email: string;
      declaration: string;
      sentAt: string;
      cancelled: boolean;
    }
  | { ok: false; message: string; errors?: Record<string, string> };

const WITHDRAWAL_ERRORS: Record<string, string> = {
  order_not_found:
    "Nous ne trouvons pas de commande avec ce numéro et cette adresse e-mail. Vérifiez qu'il s'agit bien de l'adresse utilisée pour la commande.",
  withdrawal_not_applicable:
    "Cette commande est déjà annulée, remboursée ou fait déjà l'objet d'une rétractation.",
  withdrawal_period_expired:
    "Le délai de rétractation de 14 jours après la livraison est dépassé pour cette commande. Contactez-nous si vous pensez qu'il s'agit d'une erreur.",
};

export async function submitWithdrawal(
  input: Record<string, string>,
  turnstileToken: string | null,
): Promise<WithdrawalResult> {
  const parsed = withdrawalSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, message: "Certains champs sont à corriger.", errors };
  }
  const d = parsed.data;
  const ip = await clientIp();
  if (!(await allowRequest("retractation", ip, 10, 600))) {
    return {
      ok: false,
      message: "Trop de demandes. Patientez quelques minutes avant de réessayer.",
    };
  }
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return { ok: false, message: "La vérification anti-robot a échoué. Rechargez la page." };
  }
  const { data, error } = await createAdminClient().rpc("request_withdrawal", {
    p_order_number: d.number,
    p_email: d.email,
    p_first_name: d.first_name,
    p_last_name: d.last_name,
    p_iban: d.iban || undefined,
    p_ip: ip ?? undefined,
  });
  if (error || !data) {
    const code = Object.keys(WITHDRAWAL_ERRORS).find((k) => error?.message.includes(k));
    if (!code) console.error("Rétractation impossible :", error?.message);
    return { ok: false, message: code ? WITHDRAWAL_ERRORS[code]! : GENERIC };
  }
  const r = data as {
    withdrawal_id: string;
    order_number: string;
    status: string;
    declaration: string;
    created_at: string;
    email: string;
  };
  const { data: order } = await createAdminClient()
    .from("orders")
    .select("id")
    .eq("number", r.order_number)
    .single();
  if (order) {
    if (r.status === "cancelled") await refreshArtworks(order.id);
    sendQueued(order.id);
  }
  return {
    ok: true,
    orderNumber: r.order_number,
    email: r.email,
    declaration: r.declaration,
    sentAt: formatDateTime(r.created_at),
    cancelled: r.status === "cancelled",
  };
}

// ---------------------------------------------------------------------------
// Espace client depuis la page de commande (12.6, point 11) : lien magique envoyé à l'adresse
// de la commande, sans rien saisir.
// ---------------------------------------------------------------------------
export async function inviteToAccount(number: string, token: string): Promise<ActionResult> {
  const loaded = await loadOrderWithToken(String(number ?? ""), String(token ?? ""));
  if (!loaded) return { ok: false, message: "Commande introuvable." };
  const ip = await clientIp();
  if (!(await allowRequest("lien-magique", ip, 5, 600))) {
    return {
      ok: false,
      message: "Trop de demandes. Patientez quelques minutes avant de réessayer.",
    };
  }
  const sent = await sendMagicLink(loaded.order.email, `/compte/commandes/${loaded.order.number}`);
  return sent
    ? {
        ok: true,
        message: `C'est envoyé ! Ouvrez l'e-mail reçu à ${loaded.order.email} pour accéder à votre espace.`,
      }
    : { ok: false, message: GENERIC };
}
