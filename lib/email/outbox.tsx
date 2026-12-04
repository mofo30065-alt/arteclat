import "server-only";

import { render } from "@react-email/render";
import type { ReactElement } from "react";
import { publicEnv } from "@/lib/env";
import { emailContext, ensureProforma, loadOrderById, orderUrl, viewOf } from "@/lib/order/server";
import { qrPng } from "@/lib/order/qr";
import { epcPayload } from "@/lib/order/transfer";
import { getPublicSettings } from "@/lib/site/data";
import { whatsappHref } from "@/lib/site/whatsapp";
import { artworkImageUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminNewOrderEmail, adminNewOrderSubject } from "./templates/AdminNewOrder";
import { OrderCreatedEmail, orderCreatedSubject, QR_CID } from "./templates/OrderCreated";
import { emailMode, sendEmail, type OutgoingEmail } from "./transport";

/**
 * File d'envoi des e-mails (`email_outbox`, remplie par les fonctions SQL). Chaque ligne est
 * « réservée » avant l'envoi (compteur de tentatives) pour ne jamais partir deux fois quand deux
 * traitements se croisent. Échec : nouvelle tentative plus tard, 5 au maximum.
 * Phase 7 : e-mail 1 (`order_created`) et A1 (`admin_new_order`). Les autres modèles arrivent
 * en phase 8 ; leurs lignes restent en attente d'ici là.
 */

type Row = {
  id: number;
  template: string;
  to_email: string | null;
  order_id: string | null;
  data: unknown;
  attempts: number;
};

const MAX_ATTEMPTS = 5;
const CLOCK_SKEW_MS = 120_000;

async function html(el: ReactElement) {
  return { html: await render(el), text: await render(el, { plainText: true }) };
}

function adminRecipient(): string {
  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (to) return to;
  if (emailMode() === "fichier") return "admin (ADMIN_NOTIFICATION_EMAIL non renseignée)";
  throw new Error("ADMIN_NOTIFICATION_EMAIL manquante.");
}

const builders: Record<string, (row: Row) => Promise<OutgoingEmail>> = {
  async order_created(row) {
    const loaded = await loadOrderById(row.order_id!);
    if (!loaded) throw new Error("commande introuvable");
    const s = await getPublicSettings();
    const o = await viewOf(loaded, s);
    const [pdf, qr] = await Promise.all([ensureProforma(loaded, s), qrPng(epcPayload(o.transfer))]);
    const body = await html(
      <OrderCreatedEmail
        o={o}
        ctx={emailContext(s, o.number)}
        orderUrl={orderUrl(loaded.order, true)}
        shippingDelay={s.shop.shipping_delay_label}
        imageUrl={artworkImageUrl}
      />,
    );
    return {
      to: row.to_email ?? loaded.order.email,
      subject: orderCreatedSubject(o),
      ...body,
      replyTo: s.company.email.includes("@") ? s.company.email : undefined,
      attachments: [
        { filename: `proforma-${o.number}.pdf`, content: pdf, contentType: "application/pdf" },
        { filename: "qr-virement.png", content: qr, contentType: "image/png", contentId: QR_CID },
      ],
    };
  },

  async admin_new_order(row) {
    const loaded = await loadOrderById(row.order_id!);
    if (!loaded) throw new Error("commande introuvable");
    const s = await getPublicSettings();
    const o = await viewOf(loaded, s);
    const body = await html(
      <AdminNewOrderEmail
        o={o}
        ctx={{ ...emailContext(s), whatsappHref: whatsappHref(s.contact) }}
        adminUrl={`${publicEnv.siteUrl}/admin`}
      />,
    );
    return { to: adminRecipient(), subject: adminNewOrderSubject(o), ...body, replyTo: o.email };
  },
};

export const SUPPORTED_TEMPLATES = Object.keys(builders);

/** Envoie les e-mails en attente (d'une commande, ou tous). Renvoie le nombre d'e-mails envoyés. */
export async function processOutbox(
  opts: { orderId?: string; limit?: number } = {},
): Promise<number> {
  const db = createAdminClient();
  let query = db
    .from("email_outbox")
    .select("id, template, to_email, order_id, data, attempts")
    .is("sent_at", null)
    .lt("attempts", MAX_ATTEMPTS)
    // `send_after` est posé par l'horloge de la base : on tolère 2 minutes d'écart avec celle du
    // serveur, sinon un e-mail tout juste créé paraîtrait « pas encore dû » (1er délai : 5 min).
    .lte("send_after", new Date(Date.now() + CLOCK_SKEW_MS).toISOString())
    .in("template", SUPPORTED_TEMPLATES)
    .order("id")
    .limit(opts.limit ?? 20);
  if (opts.orderId) query = query.eq("order_id", opts.orderId);
  const { data: rows, error } = await query;
  if (error) throw new Error(`Lecture de la file d'e-mails impossible : ${error.message}`);

  let sent = 0;
  for (const row of rows) {
    // Réservation de la ligne : seul le traitement qui incrémente le compteur l'envoie.
    const { data: claimed } = await db
      .from("email_outbox")
      .update({ attempts: row.attempts + 1 })
      .eq("id", row.id)
      .eq("attempts", row.attempts)
      .is("sent_at", null)
      .select("id");
    if (!claimed?.length) continue;

    try {
      const email = await builders[row.template]!(row);
      await sendEmail(email);
      await db
        .from("email_outbox")
        .update({ sent_at: new Date().toISOString(), last_error: null })
        .eq("id", row.id);
      sent += 1;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error(`E-mail ${row.template} (${row.id}) non envoyé :`, message);
      // Nouvelle tentative dans 5, 10, 20… minutes.
      const delay = 5 * 2 ** row.attempts * 60_000;
      await db
        .from("email_outbox")
        .update({
          last_error: message.slice(0, 500),
          send_after: new Date(Date.now() + delay).toISOString(),
        })
        .eq("id", row.id);
    }
  }
  return sent;
}
