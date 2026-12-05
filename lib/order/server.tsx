import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import type { EmailContext } from "@/lib/email/templates/Layout";
import { publicEnv } from "@/lib/env";
import { CertificateDocument } from "@/lib/pdf/Certificate";
import type { PdfCompany, PdfImage } from "@/lib/pdf/common";
import { InvoiceDocument } from "@/lib/pdf/Invoice";
import { ProformaDocument } from "@/lib/pdf/Proforma";
import { getPublicSettings } from "@/lib/site/data";
import type { PublicSettings } from "@/lib/site/types";
import { whatsappHref } from "@/lib/site/whatsapp";
import { artworkImageUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { qrPng } from "./qr";
import { ORDER_NUMBER, ORDER_TOKEN, sameToken } from "./token";
import { epcPayload } from "./transfer";
import { orderView, type OrderItemRow, type OrderRow, type OrderView } from "./view";

export type LoadedOrder = {
  order: OrderRow & {
    access_token: string;
    user_id: string | null;
    proforma_path: string | null;
    invoice_path: string | null;
    certificate_paths: unknown;
  };
  items: OrderItemRow[];
};

const ORDER_COLUMNS =
  "id, number, payment_reference, access_token, status, user_id, email, phone, first_name, last_name, shipping_address, billing_address, company, subtotal_cents, shipping_cents, discount_cents, total_cents, amount_received_cents, reserved_until, customer_note, created_at, proforma_path, invoice_number, invoice_path, certificate_paths, paid_at, shipped_at, delivered_at, cancelled_at, cancel_reason, carrier, tracking_number, tracking_url, refunded_cents, refunded_at";

async function load(column: "id" | "number", value: string): Promise<LoadedOrder | null> {
  const db = createAdminClient();
  const { data: order, error } = await db
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq(column, value)
    .maybeSingle();
  if (error) throw new Error(`Lecture de la commande impossible : ${error.message}`);
  if (!order) return null;
  const { data: items, error: e2 } = await db
    .from("order_items")
    .select("quantity, unit_price_cents, snapshot, created_at")
    .eq("order_id", order.id)
    .order("created_at");
  if (e2) throw new Error(`Lecture des œuvres de la commande impossible : ${e2.message}`);
  return { order, items };
}

export const loadOrderById = (id: string) => load("id", id);

/** Par numéro, sans contrôle d'accès : à n'appeler qu'après avoir vérifié le propriétaire. */
export const loadOrderByNumber = (number: string) =>
  ORDER_NUMBER.test(number) ? load("number", number) : Promise.resolve(null);

/**
 * Commande accessible avec son numéro et son jeton (lien de la confirmation et de l'e-mail 1,
 * spec 12.6). Comparaison à temps constant ; `null` si l'un des deux ne correspond pas.
 */
export async function loadOrderWithToken(
  number: string,
  token: string,
): Promise<LoadedOrder | null> {
  if (!ORDER_NUMBER.test(number) || !ORDER_TOKEN.test(token)) return null;
  const found = await load("number", number);
  return found && sameToken(found.order.access_token, token) ? found : null;
}

export function orderUrl(o: { number: string; access_token: string }, absolute = false) {
  const p = `/commande/confirmation/${o.number}?t=${o.access_token}`;
  return absolute ? `${publicEnv.siteUrl}${p}` : p;
}

export async function viewOf(loaded: LoadedOrder, settings?: PublicSettings): Promise<OrderView> {
  const s = settings ?? (await getPublicSettings());
  return orderView(loaded.order, loaded.items, s.bank);
}

export function emailContext(s: PublicSettings, withdrawalFor?: string): EmailContext {
  const c = s.company;
  return {
    siteUrl: publicEnv.siteUrl,
    company: {
      legalName: c.legal_name,
      address: c.address ?? "",
      email: c.email,
      phone: c.phone,
      siret: c.siret ?? "",
    },
    whatsappHref: whatsappHref(s.contact),
    withdrawalHref: withdrawalFor
      ? `${publicEnv.siteUrl}/renoncer-au-contrat?commande=${encodeURIComponent(withdrawalFor)}`
      : null,
  };
}

// ---------------------------------------------------------------------------
// Facture proforma
// ---------------------------------------------------------------------------

async function fetchImage(url: string): Promise<PdfImage | null> {
  const format = /\.png$/i.test(url) ? "png" : /\.jpe?g$/i.test(url) ? "jpg" : null;
  if (!format) return null; // WebP et autres : non pris en charge par le moteur PDF.
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return { data: Buffer.from(await res.arrayBuffer()), format };
  } catch {
    return null;
  }
}

let logoCache: PdfImage | null | undefined;
export async function logo(): Promise<PdfImage | null> {
  if (logoCache !== undefined) return logoCache;
  try {
    const data = await readFile(
      path.join(process.cwd(), "public/brand/png/logo-horizontal-noir-2000.png"),
    );
    logoCache = { data, format: "png" };
  } catch {
    logoCache = null;
  }
  return logoCache;
}

export function pdfCompany(s: PublicSettings): PdfCompany {
  const c = s.company;
  return {
    legalName: c.legal_name,
    legalForm: c.legal_form ?? "",
    capital: c.capital ?? "",
    address: c.address ?? "",
    siret: c.siret ?? "",
    rcs: c.rcs ?? "",
    vatNumber: c.vat_number ?? "",
    email: c.email,
    phone: c.phone,
  };
}

const lineImages = (o: OrderView) =>
  Promise.all(o.lines.map((l) => (l.imagePath ? fetchImage(artworkImageUrl(l.imagePath)) : null)));

export async function renderProforma(o: OrderView, s: PublicSettings): Promise<Buffer> {
  const [logoImage, qr, images] = await Promise.all([
    logo(),
    qrPng(epcPayload(o.transfer), 480),
    lineImages(o),
  ]);
  return renderToBuffer(
    <ProformaDocument
      o={o}
      company={pdfCompany(s)}
      vatMention={s.shop.vat_mention ?? null}
      reservationDays={s.shop.reservation_days}
      withdrawalDays={s.shop.withdrawal_days}
      logo={logoImage}
      qr={{ data: qr, format: "png" }}
      images={images}
    />,
  );
}

/** Proforma stockée dans le bucket privé `documents` ; générée et enregistrée à la 1re demande. */
export async function ensureProforma(
  loaded: LoadedOrder,
  settings?: PublicSettings,
): Promise<Buffer> {
  const db = createAdminClient();
  const { order } = loaded;
  if (order.proforma_path) {
    const { data } = await db.storage.from("documents").download(order.proforma_path);
    if (data) return Buffer.from(await data.arrayBuffer());
  }
  const s = settings ?? (await getPublicSettings());
  const pdf = await renderProforma(await viewOf(loaded, s), s);
  const file = `commandes/${order.number}/proforma-${order.number}.pdf`;
  const { error } = await db.storage
    .from("documents")
    .upload(file, pdf, { contentType: "application/pdf", upsert: true });
  if (!error) {
    await db.from("orders").update({ proforma_path: file }).eq("id", order.id);
    order.proforma_path = file;
  } else {
    console.error("Proforma non enregistrée :", error.message);
  }
  return pdf;
}

/** Lit un document privé déjà enregistré, ou `null`. */
async function readStored(file: string | null | undefined): Promise<Buffer | null> {
  if (!file) return null;
  const { data } = await createAdminClient().storage.from("documents").download(file);
  return data ? Buffer.from(await data.arrayBuffer()) : null;
}

// ---------------------------------------------------------------------------
// Facture définitive (14.4) : générée une seule fois, puis toujours relue telle quelle.
// ---------------------------------------------------------------------------

/** Statuts où la commande a été payée (facture et certificats disponibles). */
export const PAID_STATUSES = new Set([
  "paid",
  "preparing",
  "shipped",
  "delivered",
  "withdrawal_requested",
  "refunded",
]);

export function hasInvoice(o: Pick<OrderView, "invoiceNumber" | "paidDate">) {
  return !!o.invoiceNumber && !!o.paidDate;
}

export async function ensureInvoice(
  loaded: LoadedOrder,
  settings?: PublicSettings,
): Promise<Buffer | null> {
  const { order } = loaded;
  const stored = await readStored(order.invoice_path);
  if (stored) return stored;
  const s = settings ?? (await getPublicSettings());
  const o = await viewOf(loaded, s);
  if (!o.invoiceNumber || !o.paidDate) return null;
  const [logoImage, images] = await Promise.all([logo(), lineImages(o)]);
  const pdf = await renderToBuffer(
    <InvoiceDocument
      o={{ ...o, invoiceNumber: o.invoiceNumber, paidDate: o.paidDate }}
      company={pdfCompany(s)}
      vatMention={s.shop.vat_mention ?? null}
      logo={logoImage}
      images={images}
    />,
  );
  const file = `commandes/${order.number}/facture-${o.invoiceNumber}.pdf`;
  const db = createAdminClient();
  // upsert: false — une facture émise n'est jamais réécrite.
  const { error } = await db.storage
    .from("documents")
    .upload(file, pdf, { contentType: "application/pdf", upsert: false });
  if (!error || /exists|duplicate/i.test(error.message)) {
    await db.from("orders").update({ invoice_path: file }).eq("id", order.id);
    order.invoice_path = file;
    if (error) return (await readStored(file)) ?? pdf;
  } else {
    console.error("Facture non enregistrée :", error.message);
  }
  return pdf;
}

// ---------------------------------------------------------------------------
// Certificats d'authenticité (15) : un par ligne de commande payée.
// ---------------------------------------------------------------------------

export function certificateId(o: OrderView, index: number) {
  return o.lines[index]?.certificateNumber || `${o.number}-${index + 1}`;
}

export async function ensureCertificate(
  loaded: LoadedOrder,
  index: number,
  settings?: PublicSettings,
): Promise<Buffer | null> {
  const { order } = loaded;
  const paths = (
    order.certificate_paths && typeof order.certificate_paths === "object"
      ? order.certificate_paths
      : {}
  ) as Record<string, string>;
  const stored = await readStored(paths[String(index)]);
  if (stored) return stored;

  const s = settings ?? (await getPublicSettings());
  const o = await viewOf(loaded, s);
  const line = o.lines[index];
  if (!line || !o.paidDate || !PAID_STATUSES.has(o.status) || o.status === "refunded") return null;

  const db = createAdminClient();
  let signature: string | null = null;
  if (line.slug) {
    const { data } = await db
      .from("artworks")
      .select("signature")
      .eq("slug", line.slug)
      .maybeSingle();
    signature = data?.signature ?? null;
  }
  const [logoImage, image] = await Promise.all([
    logo(),
    line.imagePath ? fetchImage(artworkImageUrl(line.imagePath)) : null,
  ]);
  const pdf = await renderToBuffer(
    <CertificateDocument
      line={line}
      buyer={[o.firstName, o.lastName].filter(Boolean).join(" ")}
      orderNumber={o.number}
      paidDate={o.paidDate}
      certificateId={certificateId(o, index)}
      signature={signature}
      company={pdfCompany(s)}
      logo={logoImage}
      image={image}
    />,
  );
  const file = `commandes/${order.number}/certificat-${order.number}-${index + 1}.pdf`;
  const { error } = await db.storage
    .from("documents")
    .upload(file, pdf, { contentType: "application/pdf", upsert: true });
  if (!error) {
    const next = { ...paths, [String(index)]: file };
    await db.from("orders").update({ certificate_paths: next }).eq("id", order.id);
    order.certificate_paths = next;
  } else {
    console.error("Certificat non enregistré :", error.message);
  }
  return pdf;
}
