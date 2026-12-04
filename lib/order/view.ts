/**
 * Vue d'une commande, partagée par la page de confirmation, l'e-mail 1, l'e-mail admin et la
 * facture proforma (spec 12.1 point 2 : à l'écran, par e-mail et en PDF, les mêmes informations).
 * Module pur : les lignes viennent de la copie figée `order_items.snapshot` (12.5).
 */
import { formatDimensions } from "@/lib/catalog/card";
import { countryName } from "./countries";
import { transferDetails, formatDate, type BankSettings, type TransferDetails } from "./transfer";

export type Address = {
  first_name?: string;
  last_name?: string;
  line1: string;
  line2?: string | null;
  postal_code: string;
  city: string;
  country: string;
};

export type OrderRow = {
  id: string;
  number: string;
  payment_reference: string;
  status: string;
  email: string;
  phone: string | null;
  first_name: string | null;
  last_name: string | null;
  shipping_address: unknown;
  billing_address: unknown;
  company: unknown;
  subtotal_cents: number;
  shipping_cents: number;
  discount_cents: number;
  total_cents: number;
  amount_received_cents: number;
  reserved_until: string;
  customer_note: string | null;
  created_at: string;
  // Vie de la commande (phase 8) : absents des lectures qui n'en ont pas besoin.
  invoice_number?: string | null;
  paid_at?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  carrier?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
  refunded_cents?: number;
  refunded_at?: string | null;
};

export type OrderItemRow = {
  quantity: number;
  unit_price_cents: number;
  snapshot: unknown;
};

type Snapshot = {
  title?: string;
  slug?: string;
  artist?: string;
  reference?: string | null;
  type_label?: string | null;
  technique?: string | null;
  support?: string | null;
  width_cm?: number | null;
  height_cm?: number | null;
  kind?: "unique" | "edition";
  edition_size?: number | null;
  edition_number?: string | null;
  certificate_number?: string | null;
  image_path?: string | null;
  variant_label?: string | null;
};

export type OrderLine = {
  title: string;
  artist: string;
  slug: string | null;
  /** « Tableau — 60 × 60 cm », « Photographie — format 30 × 40 cm » */
  details: string;
  /** « Pièce unique », « Édition limitée à 30 exemplaires » */
  kindLabel: string | null;
  technique: string | null;
  quantity: number;
  unitCents: number;
  totalCents: number;
  imagePath: string | null;
  reference: string | null;
  /** Numéro d'exemplaire (« 12/30 ») pour une édition, s'il est connu. */
  editionNumber: string | null;
  certificateNumber: string | null;
  /** Dimensions seules (« 60 × 60 cm »), pour le certificat. */
  dimensions: string | null;
};

export type OrderView = {
  number: string;
  status: string;
  date: string;
  email: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  lines: OrderLine[];
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  shipping: string[];
  billing: string[];
  company: { name: string; vat: string | null } | null;
  note: string | null;
  transfer: TransferDetails;
  amountReceivedCents: number;
  invoiceNumber: string | null;
  /** Dates au format « 4 décembre 2026 » (null si l'étape n'a pas eu lieu). */
  paidDate: string | null;
  shippedDate: string | null;
  deliveredDate: string | null;
  cancelledDate: string | null;
  cancelReason: string | null;
  tracking: { carrier: string; number: string; url: string | null } | null;
  refundedCents: number;
  refundedDate: string | null;
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Adresse sur plusieurs lignes : nom, rue, complément, « 75011 Paris », pays. */
export function addressLines(a: unknown): string[] {
  if (!isObj(a)) return [];
  const name = [str(a.first_name), str(a.last_name)].filter(Boolean).join(" ");
  const country = str(a.country);
  return [
    name,
    str(a.line1),
    str(a.line2),
    [str(a.postal_code), str(a.city)].filter(Boolean).join(" "),
    country ? countryName(country) : null,
  ].filter((l): l is string => !!l);
}

function line(item: OrderItemRow): OrderLine {
  const s = (isObj(item.snapshot) ? item.snapshot : {}) as Snapshot;
  const dims = formatDimensions(s.width_cm ?? null, s.height_cm ?? null);
  const size = s.variant_label ? `format ${s.variant_label}` : dims;
  const kindLabel =
    s.kind === "unique"
      ? "Pièce unique"
      : s.kind === "edition"
        ? s.edition_size
          ? `Édition limitée à ${s.edition_size} exemplaires`
          : "Édition limitée"
        : null;
  return {
    title: s.title ?? "Œuvre",
    artist: s.artist ?? "",
    slug: s.slug ?? null,
    details: [s.type_label, size].filter(Boolean).join(" — "),
    kindLabel,
    technique: [s.technique, s.support].filter(Boolean).join(" sur ") || null,
    quantity: item.quantity,
    unitCents: item.unit_price_cents,
    totalCents: item.unit_price_cents * item.quantity,
    imagePath: s.image_path ?? null,
    reference: s.reference ?? null,
    editionNumber: s.kind === "edition" ? (s.edition_number ?? null) : null,
    certificateNumber: s.certificate_number ?? null,
    dimensions: dims || (s.variant_label ?? null),
  };
}

export function orderView(order: OrderRow, items: OrderItemRow[], bank: BankSettings): OrderView {
  const company = isObj(order.company) ? order.company : null;
  return {
    number: order.number,
    status: order.status,
    date: formatDate(order.created_at),
    email: order.email,
    phone: order.phone,
    firstName: order.first_name ?? "",
    lastName: order.last_name ?? "",
    lines: items.map(line),
    subtotalCents: order.subtotal_cents,
    shippingCents: order.shipping_cents,
    discountCents: order.discount_cents,
    totalCents: order.total_cents,
    shipping: addressLines(order.shipping_address),
    billing: addressLines(order.billing_address),
    company:
      company && str(company.name) ? { name: str(company.name)!, vat: str(company.vat) } : null,
    note: order.customer_note,
    transfer: transferDetails(order, bank),
    amountReceivedCents: order.amount_received_cents,
    invoiceNumber: order.invoice_number ?? null,
    paidDate: order.paid_at ? formatDate(order.paid_at) : null,
    shippedDate: order.shipped_at ? formatDate(order.shipped_at) : null,
    deliveredDate: order.delivered_at ? formatDate(order.delivered_at) : null,
    cancelledDate: order.cancelled_at ? formatDate(order.cancelled_at) : null,
    cancelReason: order.cancel_reason ?? null,
    tracking:
      order.carrier && order.tracking_number
        ? { carrier: order.carrier, number: order.tracking_number, url: order.tracking_url ?? null }
        : null,
    refundedCents: order.refunded_cents ?? 0,
    refundedDate: order.refunded_at ? formatDate(order.refunded_at) : null,
  };
}

const WITHDRAWABLE = new Set(["paid", "preparing", "shipped", "delivered"]);

/**
 * La rétractation en ligne est-elle ouverte (14.3) ? Commande payée, jusqu'à N jours après la
 * livraison. Une commande non payée s'annule simplement.
 */
export function canWithdraw(
  status: string,
  deliveredAt: string | null | undefined,
  days: number,
  now = Date.now(),
) {
  if (!WITHDRAWABLE.has(status)) return false;
  if (!deliveredAt) return true;
  return now <= new Date(deliveredAt).getTime() + days * 86_400_000;
}
