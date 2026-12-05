// @vitest-environment node
/**
 * Phase 8 : facture et certificat (contenu du PDF), accusé de réception de rétractation horodaté,
 * e-mails de relance, IBAN masqué et ouverture de la rétractation.
 */
import { inflateSync } from "node:zlib";
import { renderToBuffer } from "@react-pdf/renderer";
import { render } from "@react-email/render";
import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://exemple.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "cle-publique-de-test";
});
import {
  BankUpdatedEmail,
  LastDayEmail,
  PaymentReminderEmail,
  RefundEmail,
  WithdrawalAckEmail,
} from "@/lib/email/templates/Lifecycle";
import { OrderCreatedEmail } from "@/lib/email/templates/OrderCreated";
import { CertificateDocument } from "@/lib/pdf/Certificate";
import { InvoiceDocument } from "@/lib/pdf/Invoice";
import { formatDateTime, maskIban } from "@/lib/order/transfer";
import { canWithdraw, orderView, type OrderRow } from "@/lib/order/view";

const bank = {
  account_holder: "ART ECLAT SAS",
  iban: "FR7630006000011234567890189",
  bic: "AGRIFRPPXXX",
  bank_name: "Banque de test",
};

const company = {
  legalName: "Art Éclat",
  legalForm: "",
  capital: "",
  address: "59 Quai Saint Vincent, 96001 Lyon",
  siret: "",
  rcs: "",
  vatNumber: "",
  email: "contact@example.com",
  phone: "",
};

const ctx = {
  siteUrl: "https://art-eclat.example",
  company: {
    legalName: "Art Éclat",
    address: "59 Quai Saint Vincent, 96001 Lyon",
    email: "contact@example.com",
    phone: "",
    siret: "",
  },
  whatsappHref: null,
};

const base: OrderRow = {
  id: "00000000-0000-0000-0000-000000000002",
  number: "AE-26-00124",
  payment_reference: "AE2600124",
  status: "paid",
  email: "client@example.com",
  phone: "+33612345678",
  first_name: "Camille",
  last_name: "Durand",
  shipping_address: {
    first_name: "Camille",
    last_name: "Durand",
    line1: "12 rue des Lilas",
    postal_code: "69003",
    city: "Lyon",
    country: "FR",
  },
  billing_address: null,
  company: null,
  subtotal_cents: 45_000,
  shipping_cents: 6_000,
  discount_cents: 0,
  total_cents: 51_000,
  amount_received_cents: 51_000,
  reserved_until: "2026-12-10T22:59:59Z",
  customer_note: null,
  created_at: "2026-12-03T10:00:00Z",
  invoice_number: "FA-000007",
  paid_at: "2026-12-05T09:30:00Z",
};

const items = [
  {
    quantity: 1,
    unit_price_cents: 45_000,
    snapshot: {
      title: "Masque à gaz",
      artist: "Miss Fuck",
      slug: "masque-a-gaz-miss-fuck",
      type_label: "Édition d'art",
      width_cm: 60,
      height_cm: 60,
      kind: "edition",
      reference: "MF-042",
      edition_number: "12/50",
      technique: "Sérigraphie",
    },
  },
];

const view = orderView(base, items, bank);
const plain = (s: string) => s.replace(/[  ]/g, " ");
const cp1252 = new TextDecoder("windows-1252");
/** Comparaison insensible aux espaces (l'extraction PDF et le rendu des e-mails les découpent). */
const squash = (s: string) => s.replace(/[\s  ]+/g, "");
const contains = (text: string, ...needles: string[]) => {
  for (const n of needles) expect(squash(text)).toContain(squash(n));
};

function pdfText(pdf: Buffer): string {
  const raw = pdf.toString("latin1");
  let out = "";
  for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    let content: string;
    try {
      content = inflateSync(Buffer.from(m[1]!, "latin1")).toString("latin1");
    } catch {
      continue;
    }
    for (const tj of content.matchAll(/\[(.*?)\]\s*TJ/g)) {
      for (const h of tj[1]!.matchAll(/<([0-9a-fA-F]*)>/g)) {
        out += cp1252.decode(Buffer.from(h[1]!, "hex"));
      }
      out += "\n";
    }
  }
  return out;
}

describe("outils", () => {
  it("masque l'IBAN en gardant le pays, la clé et les 3 derniers caractères", () => {
    expect(maskIban("fr76 3000 6000 0112 3456 7890 189")).toBe("FR76 •••• •••• •••• •••• •••• 189");
    expect(maskIban("123")).toBe("••••");
  });

  it("horodate en heure de Paris", () => {
    expect(plain(formatDateTime("2026-12-04T20:35:00Z"))).toBe("4 décembre 2026 à 21 h 35");
    expect(plain(formatDateTime("2026-07-01T07:05:00Z"))).toBe("1 juillet 2026 à 9 h 05");
  });

  it("ouvre la rétractation aux commandes payées, jusqu'à 14 jours après la livraison", () => {
    const delivered = "2026-12-10T11:00:00Z";
    const day = 86_400_000;
    const t0 = new Date(delivered).getTime();
    expect(canWithdraw("paid", null, 14)).toBe(true);
    expect(canWithdraw("shipped", null, 14)).toBe(true);
    expect(canWithdraw("delivered", delivered, 14, t0 + 13 * day)).toBe(true);
    expect(canWithdraw("delivered", delivered, 14, t0 + 15 * day)).toBe(false);
    // Non payée : on annule simplement ; déjà rétractée ou remboursée : plus rien à faire.
    for (const s of ["pending_payment", "payment_partial", "cancelled", "refunded"]) {
      expect(canWithdraw(s, null, 14)).toBe(false);
    }
    expect(canWithdraw("withdrawal_requested", null, 14)).toBe(false);
  });
});

describe("documents PDF", () => {
  it("la facture porte son numéro, la désignation précise de l'œuvre et le règlement", async () => {
    const pdf = await renderToBuffer(
      <InvoiceDocument
        o={{ ...view, invoiceNumber: view.invoiceNumber!, paidDate: view.paidDate! }}
        company={company}
        vatMention="TVA non applicable, art. 293 B du CGI"
        logo={null}
        images={[null]}
      />,
    );
    const text = pdfText(pdf);
    contains(text, "FACTURE N° FA-000007");
    contains(text, "Art Éclat");
    contains(text, "59 Quai Saint Vincent, 96001 Lyon");
    expect(text).not.toContain("[À COMPLÉTER");
    expect(text).not.toContain("SIRET");
    contains(text, "5 décembre 2026");
    contains(text, "exemplaire n° 12/50");
    contains(text, "Référence MF-042");
    contains(text, "Virement bancaire");
    expect(squash(text)).toContain("510€");
    contains(text, "AE2600124");
    contains(text, "Facture acquittée.");
    contains(text, "TVA non applicable, art. 293 B du CGI");
  }, 30_000);

  it("le certificat d'authenticité identifie l'œuvre, l'artiste et l'acheteur", async () => {
    const pdf = await renderToBuffer(
      <CertificateDocument
        line={view.lines[0]!}
        buyer="Camille Durand"
        orderNumber={view.number}
        paidDate={view.paidDate!}
        certificateId="AE-26-00124-1"
        signature="Signée en bas à droite"
        company={company}
        logo={null}
        image={null}
      />,
    );
    const text = pdfText(pdf);
    contains(text, "CERTIFICAT D'AUTHENTICITÉ");
    contains(text, "N° AE-26-00124-1");
    contains(text, "Miss Fuck");
    contains(text, "Masque à gaz");
    contains(text, "Sérigraphie");
    contains(text, "exemplaire n° 12/50");
    contains(text, "Signée en bas à droite");
    contains(text, "Camille Durand");
    contains(text, "AE-26-00124");
  }, 30_000);
});

describe("e-mails de la vie de la commande", () => {
  const pending = orderView(
    {
      ...base,
      status: "pending_payment",
      amount_received_cents: 0,
      invoice_number: null,
      paid_at: null,
    },
    items,
    bank,
  );
  const common = {
    ctx,
    orderUrl: "https://art-eclat.example/commande/confirmation/AE-26-00124?t=x",
    imageUrl: (p: string) => `https://cdn.example/${p}`,
  };

  it("les relances (48 h, veille) reprennent les informations de virement", async () => {
    for (const Email of [PaymentReminderEmail, LastDayEmail]) {
      const html = plain(await render(<Email o={pending} {...common} />));
      const t = pending.transfer;
      for (const value of [t.iban, t.amount, t.reference, t.deadline]) {
        expect(html).toContain(plain(value));
      }
      expect(html).toContain(common.orderUrl);
      expect(html).not.toContain("[À COMPLÉTER");
      expect(html).not.toContain("SIRET");
      expect(html).not.toContain("appelez-nous au");
    }
  });

  it("explique le titulaire gestionnaire et les nouvelles coordonnées dans les e-mails", async () => {
    const managerOrder = orderView(
      {
        ...base,
        status: "pending_payment",
        amount_received_cents: 0,
        invoice_number: null,
        paid_at: null,
      },
      items,
      { ...bank, account_holder: "Camille Martin" },
    );
    const created = plain(
      await render(
        <OrderCreatedEmail o={managerOrder} {...common} shippingDelay="3 à 5 jours ouvrés" />,
      ),
    );
    const updated = plain(await render(<BankUpdatedEmail o={managerOrder} {...common} />));

    for (const html of [created, updated]) {
      expect(html).toContain("gestionnaire mandaté par Art Éclat");
      expect(html).toContain("Camille Martin");
    }
    expect(updated).toContain("coordonnées de virement");
    expect(updated).toContain("contactez-nous pour confirmer sa réception");
  });

  it("l'accusé de réception de rétractation est horodaté et reprend la déclaration", async () => {
    const sentAt = formatDateTime("2026-12-12T15:42:00Z");
    const html = plain(
      await render(
        <WithdrawalAckEmail
          o={orderView({ ...base, status: "withdrawal_requested" }, items, bank)}
          {...common}
          w={{
            declaration:
              "Je soussigné(e) Camille Durand notifie par la présente ma rétractation du contrat portant sur la commande AE-26-00124.",
            firstName: "Camille",
            lastName: "Durand",
            email: "client@example.com",
            sentAt,
            ibanMasked: maskIban("FR7630006000011234567890189"),
          }}
          returnInfo="Renvoyez l'œuvre dans son emballage d'origine."
        />,
      ),
    );
    expect(html).toContain("12 décembre 2026 à 16 h 42");
    expect(html).toContain("ma rétractation du contrat portant sur la commande AE-26-00124");
    expect(html).toContain("FR76 •••• •••• •••• •••• •••• 189");
    expect(html).toContain("au plus tard 14 jours");
  });

  it("l'e-mail de remboursement indique le montant, la date et le compte masqué", async () => {
    const html = plain(
      await render(
        <RefundEmail
          o={view}
          {...common}
          amountCents={51_000}
          date="20 décembre 2026"
          ibanMasked="FR76 •••• 189"
        />,
      ),
    );
    expect(squash(html)).toContain("510€");
    expect(html).toContain("20 décembre 2026");
    expect(html).toContain("FR76 •••• 189");
  });
});
