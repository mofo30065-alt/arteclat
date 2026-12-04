// @vitest-environment node
/**
 * Phase 7 : informations de virement identiques à l'écran, dans l'e-mail 1 et dans la proforma ;
 * QR EPC décodable ; formulaire de commande (schéma partagé navigateur / serveur).
 */
import { inflateSync } from "node:zlib";
import { renderToBuffer } from "@react-pdf/renderer";
import { render } from "@react-email/render";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import QRCode from "qrcode";
import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://exemple.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "cle-publique-de-test";
});
import { OrderCreatedEmail } from "@/lib/email/templates/OrderCreated";
import { ProformaDocument } from "@/lib/pdf/Proforma";
import { outsideEu } from "@/lib/order/countries";
import { checkoutSchema, fieldErrors, normalizePhone, suggestEmail } from "@/lib/order/schema";
import {
  epcPayload,
  formatDeadline,
  groupIban,
  previewDeadline,
  transferDetails,
} from "@/lib/order/transfer";
import { orderView, type OrderRow } from "@/lib/order/view";

const bank = {
  account_holder: "ART ECLAT SAS",
  iban: "fr76 3000 6000 0112 3456 7890 189",
  bic: "agrifrpp xxx",
  bank_name: "Banque de test",
};

const order: OrderRow = {
  id: "00000000-0000-0000-0000-000000000001",
  number: "AE-26-00123",
  payment_reference: "AE2600123",
  status: "pending_payment",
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
  amount_received_cents: 0,
  // 10 décembre 2026, 23 h 59 59 à Paris (UTC+1)
  reserved_until: "2026-12-10T22:59:59Z",
  customer_note: null,
  created_at: "2026-12-03T10:00:00Z",
};

const items = [
  {
    quantity: 1,
    unit_price_cents: 45_000,
    snapshot: {
      title: "Masque à gaz",
      artist: "Miss Fuck",
      slug: "masque-a-gaz-miss-fuck",
      type_label: "Tableau",
      width_cm: 60,
      height_cm: 60,
      kind: "unique",
    },
  },
];

const view = orderView(order, items, bank);
const t = view.transfer;

const cp1252 = new TextDecoder("windows-1252");

/** Texte d'un PDF (polices standard : chaînes hexadécimales WinAnsi dans des flux compressés). */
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
  return plain(out);
}

const plain = (s: string) => s.replace(/[  ]/g, " ");

describe("informations de virement", () => {
  it("normalise l'IBAN, le BIC, le montant restant dû et la date limite", () => {
    expect(t.iban).toBe("FR76 3000 6000 0112 3456 7890 189");
    expect(t.ibanRaw).toBe("FR7630006000011234567890189");
    expect(t.bic).toBe("AGRIFRPPXXX");
    expect(plain(t.amount)).toBe("510,00 €");
    expect(t.reference).toBe("AE2600123");
    expect(plain(t.deadline)).toBe("jeudi 10 décembre 2026 à 23 h 59");
    expect(groupIban("de89370400440532013000")).toBe("DE89 3704 0044 0532 0130 00");

    const partial = transferDetails({ ...order, amount_received_cents: 20_000 }, bank);
    expect(plain(partial.amount)).toBe("310,00 €");
  });

  it("formatte la date limite en heure de Paris, y compris en été", () => {
    expect(plain(formatDeadline("2026-07-01T21:59:59Z"))).toBe("mercredi 1 juillet 2026 à 23 h 59");
  });

  it("calcule l'aperçu de la date limite comme la base (jour de Paris + N jours)", () => {
    // 3 décembre 2026, 23 h 30 à Paris : encore le 3 → échéance le 10.
    expect(previewDeadline(7, new Date("2026-12-03T22:30:00Z"))).toBe(
      formatDeadline("2026-12-10T22:59:59Z"),
    );
    expect(plain(previewDeadline(7, new Date("2026-12-03T22:30:00Z")))).toBe(
      "jeudi 10 décembre 2026 à 23 h 59",
    );
    // 4 décembre 2026, 0 h 30 à Paris → échéance le 11.
    expect(plain(previewDeadline(7, new Date("2026-12-03T23:30:00Z")))).toBe(
      "vendredi 11 décembre 2026 à 23 h 59",
    );
  });

  it("produit un QR EPC069-12 dont le contenu décodé porte l'IBAN, le montant et la référence", async () => {
    const payload = epcPayload(t);
    expect(payload).toBe(
      "BCD\n002\n1\nSCT\nAGRIFRPPXXX\nART ECLAT SAS\nFR7630006000011234567890189\nEUR510.00\n\n\nAE2600123\n",
    );
    const png = PNG.sync.read(
      await QRCode.toBuffer(payload, { errorCorrectionLevel: "M", type: "png", width: 360 }),
    );
    const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    expect(decoded?.data).toBe(payload);
    const lines = decoded!.data.split("\n");
    expect(lines[6]).toBe("FR7630006000011234567890189");
    expect(lines[7]).toBe("EUR510.00");
    expect(lines[10]).toBe("AE2600123");
  });

  it("l'e-mail 1 contient exactement les informations de l'écran", async () => {
    const html = plain(
      await render(
        <OrderCreatedEmail
          o={view}
          ctx={{
            siteUrl: "https://art-eclat.example",
            company: {
              legalName: "ART ECLAT SAS",
              address: "[À COMPLÉTER : adresse]",
              email: "contact@example.com",
              phone: "[À COMPLÉTER : téléphone]",
              siret: "[À COMPLÉTER : SIRET]",
            },
            whatsappHref: null,
          }}
          orderUrl="https://art-eclat.example/commande/confirmation/AE-26-00123?t=x"
          shippingDelay="3 à 5 jours ouvrés"
          imageUrl={(p) => `https://cdn.example/${p}`}
        />,
      ),
    );
    for (const value of [t.holder, t.iban, t.bic, t.bankName, t.amount, t.reference, t.deadline]) {
      expect(html).toContain(plain(value));
    }
    expect(html).toContain("cid:qr-virement");
  });

  it("la proforma contient exactement les informations de l'écran", async () => {
    const qr = await QRCode.toBuffer(epcPayload(t), { type: "png", width: 200 });
    const pdf = await renderToBuffer(
      <ProformaDocument
        o={view}
        company={{
          legalName: "ART ECLAT SAS",
          legalForm: "SAS",
          capital: "[À COMPLÉTER]",
          address: "[À COMPLÉTER : adresse]",
          siret: "[À COMPLÉTER]",
          rcs: "[À COMPLÉTER]",
          vatNumber: "[À COMPLÉTER]",
          email: "contact@example.com",
          phone: "[À COMPLÉTER]",
        }}
        vatMention={null}
        reservationDays={7}
        withdrawalDays={14}
        logo={null}
        qr={{ data: qr, format: "png" }}
        images={[null]}
      />,
    );
    const text = pdfText(pdf);
    expect(text).toContain("FACTURE PROFORMA");
    for (const value of [t.holder, t.iban, t.bic, t.bankName, t.amount, t.reference, t.deadline]) {
      expect(text).toContain(plain(value));
    }
  }, 30_000);
});

describe("formulaire de commande", () => {
  const valid = {
    email: " Camille@Example.com ",
    phone: "06 12 34 56 78",
    first_name: "Camille",
    last_name: "Durand",
    shipping: { line1: "12 rue des Lilas", postal_code: "69003", city: "Lyon", country: "fr" },
    billing_same: true,
    payment: "virement",
    accept_terms: true,
    newsletter: false,
    cart: [{ slug: "masque-a-gaz-miss-fuck", variantId: null, qty: 1 }],
  };

  it("accepte une commande complète et normalise e-mail, téléphone et pays", () => {
    const r = checkoutSchema.parse(valid);
    expect(r.email).toBe("camille@example.com");
    expect(r.phone).toBe("+33612345678");
    expect(r.shipping.country).toBe("FR");
  });

  it("refuse sans acceptation des CGV, sans panier ou avec un autre moyen de paiement", () => {
    const r = checkoutSchema.safeParse({
      ...valid,
      accept_terms: false,
      cart: [],
      payment: "carte",
    });
    expect(r.success).toBe(false);
    const errors = fieldErrors(r.error!);
    expect(errors.accept_terms).toMatch(/conditions générales de vente/);
    expect(errors.cart).toBe("Votre panier est vide.");
    expect(errors.payment).toBeDefined();
  });

  it("signale chaque champ manquant, adresse de facturation comprise", () => {
    const r = checkoutSchema.safeParse({
      ...valid,
      email: "pas-un-email",
      phone: "12",
      shipping: { ...valid.shipping, city: " " },
      billing_same: false,
    });
    const errors = fieldErrors(r.error!);
    expect(errors.email).toBe("Cette adresse e-mail ne semble pas valide.");
    expect(errors.phone).toBe("Ce numéro de téléphone ne semble pas valide.");
    expect(errors["shipping.city"]).toBe("Indiquez la ville.");
    expect(errors["billing.line1"]).toBe("Indiquez l'adresse de facturation.");
  });

  it("reconnaît les téléphones français et internationaux", () => {
    expect(normalizePhone("+44 20 7946 0958")).toBe("+442079460958");
    expect(normalizePhone("0033 6 12 34 56 78")).toBe("+33612345678");
    expect(normalizePhone("06.12.34.56.78")).toBe("+33612345678");
    expect(normalizePhone("abc")).toBeNull();
    expect(normalizePhone("0012")).toBeNull();
  });

  it("suggère une correction des fautes de domaine courantes, sans toucher aux vrais domaines", () => {
    expect(suggestEmail("jean@gmial.com")).toBe("jean@gmail.com");
    expect(suggestEmail("jean@hotmial.fr")).toBe("jean@hotmail.fr");
    expect(suggestEmail("jean@wanadoo.fe")).toBe("jean@wanadoo.fr");
    expect(suggestEmail("jean@gmail.com")).toBeNull();
    expect(suggestEmail("jean@mac.com")).toBeNull();
    expect(suggestEmail("jean@galerie-dupont.fr")).toBeNull();
  });

  it("prévient des droits d'importation hors Union européenne", () => {
    expect(outsideEu("CH")).toBe(true);
    expect(outsideEu("GB")).toBe(true);
    expect(outsideEu("BE")).toBe(false);
    expect(outsideEu("FR")).toBe(false);
  });
});
