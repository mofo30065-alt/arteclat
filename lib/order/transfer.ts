/**
 * Informations de virement d'une commande (spec 12.6, 24.4, 24.5). Module pur.
 * La page de confirmation, l'e-mail 1 et la facture proforma utilisent tous `transferDetails` :
 * ils affichent donc exactement les mêmes informations (spec 12.1, point 2).
 */
import { formatPriceExact } from "@/lib/money";

export type BankSettings = {
  account_holder: string;
  iban: string;
  bic: string;
  bank_name: string;
  is_demo?: boolean;
};

export type TransferDetails = {
  holder: string;
  /** IBAN par groupes de 4 (affichage) ; `ibanRaw` sans espace (copie, QR). */
  iban: string;
  ibanRaw: string;
  bic: string;
  bankName: string;
  amountCents: number;
  /** « 510,00 € » */
  amount: string;
  reference: string;
  /** « mercredi 10 décembre 2026 à 23 h 59 » (heure de Paris) */
  deadline: string;
  /** Coordonnées de démonstration : ne pas payer. */
  demo: boolean;
};

const PARIS = "Europe/Paris";

export function normalizeIban(iban: string): string {
  return iban.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

/** « FR76 •••• •••• •••• •••• •••• 189 » : seuls le pays, la clé et les 3 derniers caractères. */
export function maskIban(iban: string): string {
  const n = normalizeIban(iban);
  if (n.length < 8) return "••••";
  return (n.slice(0, 4) + "•".repeat(n.length - 7) + n.slice(-3)).replace(/(.{4})(?=.)/g, "$1 ");
}

export function groupIban(iban: string): string {
  return normalizeIban(iban).replace(/(.{4})(?=.)/g, "$1 ");
}

/** « mercredi 10 décembre 2026 à 23 h 59 », heure de Paris. */
export function formatDeadline(iso: string): string {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
  const parts = new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${date} à ${Number(hour)} h ${minute}`;
}

/** « 4 décembre 2026 à 21 h 35 », heure de Paris (accusé de rétractation, 14.3). */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
  const parts = new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${date} à ${Number(hour)} h ${minute}`;
}

/**
 * Date limite de réservation d'une commande passée maintenant (aperçu du checkout) : même calcul
 * que `private.reservation_deadline` — jour de Paris + N jours, à 23 h 59.
 */
export function previewDeadline(days: number, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PARIS,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const day = new Date(Date.UTC(n("year"), n("month") - 1, n("day") + days, 12));
  const date = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(day);
  return `${date} à 23 h 59`;
}

/** « 4 décembre 2026 » */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

export function transferDetails(
  order: {
    total_cents: number;
    amount_received_cents?: number;
    payment_reference: string;
    reserved_until: string;
  },
  bank: BankSettings,
): TransferDetails {
  // Paiement partiel déjà reçu : seul le reste est demandé.
  const due = Math.max(0, order.total_cents - (order.amount_received_cents ?? 0));
  return {
    holder: bank.account_holder,
    iban: groupIban(bank.iban),
    ibanRaw: normalizeIban(bank.iban),
    bic: bank.bic.replace(/\s/g, "").toUpperCase(),
    bankName: bank.bank_name,
    amountCents: due,
    amount: formatPriceExact(due),
    reference: order.payment_reference,
    deadline: formatDeadline(order.reserved_until),
    demo: !!bank.is_demo,
  };
}

/**
 * Contenu du QR code de virement (norme EPC069-12, « QR SEPA », version 002) :
 * BCD, version, encodage UTF-8, SCT, BIC, bénéficiaire, IBAN, montant, (vide), (vide), référence.
 * Le bénéficiaire est limité à 70 caractères, la référence à 140 (champ « texte libre »).
 */
export function epcPayload(
  t: Pick<TransferDetails, "bic" | "holder" | "ibanRaw" | "amountCents" | "reference">,
) {
  const amount = (t.amountCents / 100).toFixed(2);
  return [
    "BCD",
    "002",
    "1",
    "SCT",
    t.bic,
    t.holder.slice(0, 70),
    t.ibanRaw,
    `EUR${amount}`,
    "",
    "",
    t.reference.slice(0, 140),
    "",
  ].join("\n");
}
