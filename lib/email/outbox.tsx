import "server-only";

import { render } from "@react-email/render";
import type { ReactElement } from "react";
import { publicEnv } from "@/lib/env";
import { formatPrice } from "@/lib/money";
import {
  emailContext,
  ensureInvoice,
  ensureProforma,
  loadOrderById,
  orderUrl,
  viewOf,
} from "@/lib/order/server";
import { qrPng } from "@/lib/order/qr";
import { epcPayload, formatDate, formatDateTime, maskIban } from "@/lib/order/transfer";
import { getPublicSettings } from "@/lib/site/data";
import { whatsappHref } from "@/lib/site/whatsapp";
import { artworkImageUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import type { OrderView } from "@/lib/order/view";
import { sign } from "@/lib/security/sign";
import type { PublicSettings } from "@/lib/site/types";
import { AdminNewOrderEmail, adminNewOrderSubject } from "./templates/AdminNewOrder";
import type { EmailContext } from "./templates/Layout";
import {
  AdminBankEmail,
  adminBankSubject,
  AdminOverpaymentEmail,
  adminOverpaymentSubject,
  AdminWithdrawalEmail,
  adminWithdrawalSubject,
  ArtistDigestEmail,
  artistDigestSubject,
  AvailableEmail,
  availableSubject,
  BankUpdatedEmail,
  bankUpdatedSubject,
  type BankChange,
  CancelledEmail,
  cancelledSubject,
  DeliveredEmail,
  deliveredSubject,
  ExpiredEmail,
  expiredSubject,
  ExtendedEmail,
  extendedSubject,
  LastDayEmail,
  lastDaySubject,
  OrderLinkEmail,
  orderLinkSubject,
  PartialEmail,
  partialSubject,
  PaymentReceivedEmail,
  paymentReceivedSubject,
  PaymentReminderEmail,
  paymentReminderSubject,
  RefundEmail,
  refundSubject,
  ShippedEmail,
  shippedSubject,
  WithdrawalAckEmail,
  withdrawalAckSubject,
  type WithdrawalInfo,
} from "./templates/Lifecycle";
import { OrderCreatedEmail, orderCreatedSubject, QR_CID } from "./templates/OrderCreated";
import { emailMode, sendEmail, type OutgoingEmail } from "./transport";

/**
 * File d'envoi des e-mails (`email_outbox`, remplie par les fonctions SQL). Chaque ligne est
 * « réservée » avant l'envoi (compteur de tentatives) pour ne jamais partir deux fois quand deux
 * traitements se croisent. Échec : nouvelle tentative plus tard, 5 au maximum.
 * Tous les modèles de la spec 19 (1 à 13, A1 à A3) ; un modèle inconnu reste en attente.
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

/** Commande d'une ligne de la file, avec sa vue et le contexte commun des e-mails. */
async function orderOf(row: Row, withdrawalLink = false) {
  const loaded = await loadOrderById(row.order_id!);
  if (!loaded) throw new Error("commande introuvable");
  const s = await getPublicSettings();
  const o = await viewOf(loaded, s);
  return {
    loaded,
    s,
    o,
    common: {
      o,
      ctx: emailContext(s, withdrawalLink ? o.number : undefined),
      orderUrl: orderUrl(loaded.order, true),
      imageUrl: artworkImageUrl,
    },
    to: row.to_email ?? loaded.order.email,
    replyTo: s.company.email.includes("@") ? s.company.email : undefined,
  };
}

const adminOrderUrl = (id: string) => `${publicEnv.siteUrl}/admin/commandes/${id}`;
const data = (row: Row) =>
  (row.data && typeof row.data === "object" ? row.data : {}) as Record<string, unknown>;

async function withdrawalOf(id: unknown): Promise<WithdrawalInfo> {
  const { data: w, error } = await createAdminClient()
    .from("withdrawals")
    .select("declaration, first_name, last_name, email, iban, created_at")
    .eq("id", String(id))
    .single();
  if (error || !w) throw new Error("rétractation introuvable");
  return {
    declaration: w.declaration,
    firstName: w.first_name,
    lastName: w.last_name,
    email: w.email,
    sentAt: formatDateTime(w.created_at),
    ibanMasked: w.iban ? maskIban(w.iban) : null,
  };
}

function returnInfo(s: PublicSettings) {
  const costs =
    s.shop.return_costs_paid_by === "client"
      ? " Les frais de retour sont à votre charge."
      : s.shop.return_costs_paid_by === "vendeur"
        ? " Nous prenons en charge les frais de retour."
        : "";
  return `Renvoyez-nous l'œuvre, de préférence dans son emballage d'origine, au plus tard 14 jours après votre rétractation : nous vous indiquons par e-mail l'adresse et les modalités de retour.${costs}`;
}

/** Une ligne de file → un e-mail prêt à partir. */
const simple =
  (
    subject: (o: OrderView) => string,
    Template: (p: OrderEmailProps) => ReactElement,
    withdrawalLink = false,
  ) =>
  async (row: Row): Promise<OutgoingEmail> => {
    const { common, o, to, replyTo } = await orderOf(row, withdrawalLink);
    return { to, subject: subject(o), ...(await html(<Template {...common} />)), replyTo };
  };

type OrderEmailProps = {
  o: OrderView;
  ctx: EmailContext;
  orderUrl: string;
  imageUrl: (p: string) => string;
};

const builders: Record<string, (row: Row) => Promise<OutgoingEmail>> = {
  async order_created(row) {
    const { loaded, s, o, to, replyTo } = await orderOf(row);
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
      to,
      subject: orderCreatedSubject(o),
      ...body,
      replyTo,
      attachments: [
        { filename: `proforma-${o.number}.pdf`, content: pdf, contentType: "application/pdf" },
        { filename: "qr-virement.png", content: qr, contentType: "image/png", contentId: QR_CID },
      ],
    };
  },

  async admin_new_order(row) {
    const { loaded, s, o } = await orderOf(row);
    const body = await html(
      <AdminNewOrderEmail
        o={o}
        ctx={{ ...emailContext(s), whatsappHref: whatsappHref(s.contact) }}
        adminUrl={adminOrderUrl(loaded.order.id)}
      />,
    );
    return { to: adminRecipient(), subject: adminNewOrderSubject(o), ...body, replyTo: o.email };
  },

  payment_reminder: simple(paymentReminderSubject, PaymentReminderEmail),
  reservation_last_day: simple(lastDaySubject, LastDayEmail),
  payment_partial: simple(partialSubject, PartialEmail),
  reservation_extended: simple(extendedSubject, ExtendedEmail),
  bank_details_updated: simple(bankUpdatedSubject, BankUpdatedEmail),
  order_cancelled: simple(cancelledSubject, CancelledEmail),
  order_shipped: simple(shippedSubject, ShippedEmail, true),
  delivered_review: simple(deliveredSubject, DeliveredEmail, true),
  order_link: simple((o) => orderLinkSubject(o.number), OrderLinkEmail),

  async reservation_expired(row) {
    const { common, o, to, replyTo } = await orderOf(row);
    const slugs = o.lines.map((l) => l.slug).filter((x): x is string => !!x);
    const { data: rows } = slugs.length
      ? await createAdminClient()
          .from("artworks")
          .select("slug, title")
          .in("slug", slugs)
          .eq("status", "available")
      : { data: [] };
    const body = await html(
      <ExpiredEmail
        {...common}
        stillAvailable={(rows ?? []).map((a) => ({
          title: a.title,
          url: `${publicEnv.siteUrl}/oeuvres/${a.slug}`,
        }))}
        browseUrl={`${publicEnv.siteUrl}/collections/nouveautes`}
      />,
    );
    return { to, subject: expiredSubject(), ...body, replyTo };
  },

  async payment_received(row) {
    const { loaded, s, common, o, to, replyTo } = await orderOf(row, true);
    const invoice = await ensureInvoice(loaded, s);
    const body = await html(
      <PaymentReceivedEmail {...common} shippingDelay={s.shop.shipping_delay_label} />,
    );
    return {
      to,
      subject: paymentReceivedSubject(),
      ...body,
      replyTo,
      attachments: invoice
        ? [
            {
              filename: `facture-${o.invoiceNumber}.pdf`,
              content: invoice,
              contentType: "application/pdf",
            },
          ]
        : [],
    };
  },

  async withdrawal_ack(row) {
    const { s, common, to, replyTo } = await orderOf(row);
    const w = await withdrawalOf(data(row).withdrawal_id);
    const body = await html(<WithdrawalAckEmail {...common} w={w} returnInfo={returnInfo(s)} />);
    return { to: row.to_email ?? to, subject: withdrawalAckSubject(), ...body, replyTo };
  },

  async admin_withdrawal(row) {
    const { loaded, common, o } = await orderOf(row);
    const w = await withdrawalOf(data(row).withdrawal_id);
    const body = await html(
      <AdminWithdrawalEmail
        o={o}
        ctx={common.ctx}
        w={w}
        adminUrl={adminOrderUrl(loaded.order.id)}
      />,
    );
    return { to: adminRecipient(), subject: adminWithdrawalSubject(o), ...body, replyTo: w.email };
  },

  async refund_done(row) {
    const { common, to, replyTo } = await orderOf(row);
    const d = data(row);
    const body = await html(
      <RefundEmail
        {...common}
        amountCents={Number(d.amount_cents ?? 0)}
        date={formatDate(String(d.refunded_on ?? new Date().toISOString()))}
        ibanMasked={typeof d.iban_masked === "string" ? d.iban_masked : null}
      />,
    );
    return { to, subject: refundSubject(), ...body, replyTo };
  },

  async admin_overpayment(row) {
    const { loaded, common, o } = await orderOf(row);
    const excess = Number(data(row).excess_cents ?? 0);
    const body = await html(
      <AdminOverpaymentEmail
        o={o}
        ctx={common.ctx}
        excessCents={excess}
        adminUrl={adminOrderUrl(loaded.order.id)}
      />,
    );
    return { to: adminRecipient(), subject: adminOverpaymentSubject(o, excess), ...body };
  },

  async admin_bank_changed(row) {
    const s = await getPublicSettings();
    const d = data(row);
    const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as BankChange["before"];
    const body = await html(
      <AdminBankEmail
        ctx={emailContext(s)}
        c={{
          before: obj(d.before),
          after: obj(d.after),
          actor: typeof d.actor_email === "string" ? d.actor_email : null,
          ip: typeof d.ip === "string" ? d.ip : null,
          at: formatDateTime(String(d.changed_at ?? new Date().toISOString())),
        }}
      />,
    );
    return { to: adminRecipient(), subject: adminBankSubject(), ...body };
  },

  async artwork_available(row) {
    const s = await getPublicSettings();
    const d = data(row);
    const { data: a } = await createAdminClient()
      .from("v_artworks_public")
      .select("slug, title, artist_name, image_path, price_cents, status")
      .eq("id", String(d.artwork_id))
      .maybeSingle();
    if (!a || a.status !== "available" || !a.slug) {
      throw new SkipEmail("œuvre plus disponible");
    }
    const body = await html(
      <AvailableEmail
        ctx={emailContext(s)}
        title={a.title ?? String(d.title ?? "")}
        artist={a.artist_name}
        url={`${publicEnv.siteUrl}/oeuvres/${a.slug}`}
        image={a.image_path ? artworkImageUrl(a.image_path) : null}
        price={a.price_cents != null ? formatPrice(a.price_cents) : null}
      />,
    );
    return { to: row.to_email!, subject: availableSubject(a.title ?? ""), ...body };
  },

  async artist_new_artworks(row) {
    const s = await getPublicSettings();
    const d = data(row);
    const ids = Array.isArray(d.artwork_ids) ? d.artwork_ids.map(String) : [];
    const artistId = String(d.artist_id ?? "");
    const { data: works } = await createAdminClient()
      .from("v_artworks_public")
      .select("id, slug, title, image_path, price_cents, artist_slug, status")
      .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"])
      .eq("status", "available");
    if (!works?.length) throw new SkipEmail("plus aucune œuvre disponible");
    const artist = String(d.artist_name ?? "");
    const email = row.to_email!;
    const unsubscribeUrl = `${publicEnv.siteUrl}/artistes-suivis/desinscription?${new URLSearchParams(
      { e: email, a: artistId, s: sign("follow", email.toLowerCase(), artistId) },
    )}`;
    const body = await html(
      <ArtistDigestEmail
        ctx={emailContext(s)}
        artist={artist}
        works={works.map((w) => ({
          title: w.title ?? "",
          url: `${publicEnv.siteUrl}/oeuvres/${w.slug}`,
          image: w.image_path ? artworkImageUrl(w.image_path) : null,
          price: w.price_cents != null ? formatPrice(w.price_cents) : "",
        }))}
        artistUrl={`${publicEnv.siteUrl}/collections/${works[0]!.artist_slug ?? ""}`}
        unsubscribeUrl={unsubscribeUrl}
      />,
    );
    return { to: email, subject: artistDigestSubject(artist, works.length), ...body };
  },
};

/** E-mail devenu sans objet (œuvre revendue entre-temps…) : marqué traité sans envoi. */
class SkipEmail extends Error {}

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
      if (e instanceof SkipEmail) {
        await db
          .from("email_outbox")
          .update({ sent_at: new Date().toISOString(), last_error: `non envoyé : ${message}` })
          .eq("id", row.id);
        continue;
      }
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
