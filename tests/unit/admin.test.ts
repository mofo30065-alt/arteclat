import { describe, expect, it } from "vitest";
import { auditActionLabel, changedKeys } from "@/lib/admin/audit";
import {
  copySlug,
  formatFromDimensions,
  orientationFromDimensions,
  slugsFromLines,
} from "@/lib/admin/catalog";
import { parseContent, sanitizeContent } from "@/lib/admin/content";
import { csvDate, toCsv } from "@/lib/admin/csv";
import {
  centsToInput,
  parseDecimal,
  parseEuros,
  reader,
  uniqueLines,
  isSlug,
} from "@/lib/admin/form";
import { cleanHtml } from "@/lib/admin/html";
import { bankErrorMessage, settingsPatchFromForm } from "@/lib/admin/settings";

const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
};

describe("lecture des formulaires", () => {
  it("convertit les montants en euros en centimes", () => {
    expect(parseEuros("1 350")).toBe(135000);
    expect(parseEuros("1 350,50 €")).toBe(135050);
    expect(parseEuros("60.5")).toBe(6050);
    expect(parseEuros("12,345")).toBeNull();
    expect(parseEuros("abc")).toBeNull();
    expect(centsToInput(135050)).toBe("1350,50");
    expect(centsToInput(6000)).toBe("60");
    expect(parseDecimal("72,5")).toBe(72.5);
  });

  it("lit chaînes, cases à cocher, entiers et listes", () => {
    const f = reader(form({ a: "  texte ", b: "on", n: "12", bad: "1.5", l: "un\n\ndeux\nun" }));
    expect(f.str("a")).toBe("texte");
    expect(f.opt("vide")).toBeNull();
    expect(f.bool("b")).toBe(true);
    expect(f.bool("absent")).toBe(false);
    expect(f.int("n")).toBe(12);
    expect(f.int("bad")).toBeNull();
    expect(f.lines("l")).toEqual(["un", "deux"]);
    expect(uniqueLines("a, b, a", /,/)).toEqual(["a", "b"]);
  });

  it("valide les adresses (slugs)", () => {
    expect(isSlug("mon-oeuvre-2")).toBe(true);
    expect(isSlug("Mon Oeuvre")).toBe(false);
    expect(isSlug("a--b")).toBe(false);
  });
});

describe("règles du catalogue", () => {
  it("déduit le format du plus grand côté (D66)", () => {
    expect(formatFromDimensions(30, 40)).toBe("petit");
    expect(formatFromDimensions(60, 50)).toBe("moyen");
    expect(formatFromDimensions(100, 80)).toBe("grand");
    expect(formatFromDimensions(150, 100)).toBe("tres-grand");
    expect(formatFromDimensions(null, 100)).toBeNull();
  });

  it("déduit l'orientation (carré à 3 % près)", () => {
    expect(orientationFromDimensions(100, 98)).toBe("carre");
    expect(orientationFromDimensions(120, 80)).toBe("paysage");
    expect(orientationFromDimensions(60, 90)).toBe("portrait");
  });

  it("propose une adresse libre pour une copie", () => {
    expect(copySlug("bleu", new Set())).toBe("bleu-copie");
    expect(copySlug("bleu-copie", new Set(["bleu-copie"]))).toBe("bleu-copie-2");
  });

  it("lit une sélection manuelle (slugs ou adresses de fiches)", () => {
    expect(
      slugsFromLines(["https://exemple.fr/oeuvres/Bleu-Nuit/", "rouge", "rouge", "pas valide !"]),
    ).toEqual(["bleu-nuit", "rouge"]);
  });
});

describe("assainissement du contenu", () => {
  it("retire scripts, attributs et liens dangereux", () => {
    const html = cleanHtml(
      '<p onclick="x()">Bonjour <b>vous</b><script>alert(1)</script> <a href="javascript:alert(1)">lien</a></p>',
    );
    expect(html).not.toMatch(/script|onclick|javascript/);
    expect(html).toContain("<strong>vous</strong>");
  });

  it("ouvre les liens externes dans un nouvel onglet, sans fuite du référent", () => {
    expect(cleanHtml('<p><a href="https://exemple.fr">x</a></p>')).toContain(
      'rel="noopener noreferrer"',
    );
  });

  it("filtre liens et images du contenu structuré", () => {
    expect(
      sanitizeContent({
        title: "  Titre ",
        href: "javascript:alert(1)",
        image: "https://ailleurs.fr/a.jpg",
        items: [{ href: "/collections/tableaux", image: "site/accueil/a.jpg", label: "" }],
      }),
    ).toEqual({
      title: "Titre",
      items: [{ href: "/collections/tableaux", image: "site/accueil/a.jpg" }],
    });
    expect(sanitizeContent({ href: "//evil.fr" })).toEqual({});
  });

  it("refuse un contenu illisible", () => {
    expect(parseContent("[1,2]")).toBeNull();
    expect(parseContent("{pas du json")).toBeNull();
    expect(parseContent('{"label":"MENU"}')).toEqual({ label: "MENU" });
  });
});

describe("paramètres", () => {
  const valid: Record<string, string> = {
    company_legal_name: "Art Éclat SAS",
    company_legal_form: "SAS",
    company_capital: "1 000 €",
    company_siret: "[À COMPLÉTER : SIRET]",
    company_rcs: "[À COMPLÉTER : RCS]",
    company_vat_number: "[À COMPLÉTER : TVA]",
    company_address: "[À COMPLÉTER : adresse]",
    company_phone: "01 23 45 67 89",
    company_email: "contact@exemple.fr",
    company_response_hours: "Réponse sous 24 h ouvrées",
    company_publication_director: "[À COMPLÉTER : directeur]",
    company_host: "[À COMPLÉTER : hébergeur]",
    shop_reservation_days: "7",
    shop_reminder_after_hours: "48",
    shop_partial_payment_extension_days: "3",
    shop_withdrawal_days: "14",
    shop_shipping_euros: "60",
    shop_shipping_delay_label: "3 à 5 jours ouvrés",
    shop_vat_regime: "franchise en base de TVA",
    shop_vat_mention: "TVA non applicable, art. 293 B du CGI",
    shop_return_costs_paid_by: "client",
    shop_terms_version: "2026-12",
    shop_show_card_unavailable: "on",
    legal_mediator_name: "[À COMPLÉTER : médiateur]",
    legal_mediator_url: "",
    contact_whatsapp_number: "+33 7 48 29 17 57",
    announcements: "MESSAGE 1\nMESSAGE 2\n",
  };

  it("construit le correctif sans jamais toucher aux coordonnées bancaires", () => {
    const r = settingsPatchFromForm(form(valid));
    expect(r.errors).toEqual([]);
    expect(r.patch).not.toHaveProperty("bank");
    expect(r.patch?.shop).toMatchObject({
      shipping_cents: 6000,
      reservation_days: 7,
      vat_regime: "franchise en base de TVA",
      vat_mention: "TVA non applicable, art. 293 B du CGI",
      return_costs_paid_by: "client",
      show_card_unavailable: true,
      transparent_header: false,
    });
    expect(r.patch?.contact).toMatchObject({ whatsapp_number: "+33748291757" });
    expect(r.patch?.announcements).toEqual(["MESSAGE 1", "MESSAGE 2"]);
  });

  it("autorise les identifiants juridiques laissés vides et valide les autres champs", () => {
    const r = settingsPatchFromForm(
      form({
        ...valid,
        company_legal_form: "",
        company_capital: "",
        company_siret: "",
        company_rcs: "",
        company_vat_number: "",
        company_publication_director: "",
        company_host: "",
        social_instagram: "http://x",
      }),
    );
    expect(r.patch).toBeNull();
    expect(r.errors.join(" ")).toMatch(/Instagram/);

    const blankLegalFields = settingsPatchFromForm(
      form({
        ...valid,
        company_legal_form: "",
        company_capital: "",
        company_siret: "",
        company_rcs: "",
        company_vat_number: "",
        company_publication_director: "",
        company_host: "",
      }),
    );
    expect(blankLegalFields.errors).toEqual([]);
    expect(blankLegalFields.patch?.company).toMatchObject({
      legal_form: "",
      capital: "",
      siret: "",
      rcs: "",
      vat_number: "",
      publication_director: "",
      host: "",
    });
  });

  it("traduit les erreurs de l'IBAN", () => {
    expect(bankErrorMessage("iban_confirmation_mismatch")).toMatch(/pas identiques/);
    expect(bankErrorMessage("invalid_iban")).toMatch(/IBAN invalide/);
  });
});

describe("export CSV et journal", () => {
  it("produit un CSV lisible par Excel et neutralise les formules", () => {
    const csv = toCsv(
      ["E-mail", "Nom"],
      [
        ["a@b.fr", 'Dupont; "Jo"'],
        ["=HYPERLINK()", null],
      ],
    );
    expect(csv.startsWith("\uFEFFE-mail;Nom\r\n")).toBe(true);
    expect(csv).toContain('a@b.fr;"Dupont; ""Jo"""');
    expect(csv).toContain("'=HYPERLINK()");
  });

  it("formate les dates en heure de Paris", () => {
    expect(csvDate("2026-12-05T13:30:00Z")).toBe("05/12/2026 14:30");
    expect(csvDate(null)).toBe("");
  });

  it("résume les changements du journal", () => {
    expect(changedKeys({ title: "a", updated_at: "x" }, { title: "b", price_cents: 1 })).toEqual([
      "price_cents",
      "title",
    ]);
    expect(changedKeys({ changes: { shop: {} } }, { changes: { shop: {} } })).toEqual(["shop"]);
    expect(auditActionLabel("artworks.update")).toBe("modification");
    expect(auditActionLabel("bank.update")).toMatch(/bancaires/);
  });
});
