import { describe, expect, it } from "vitest";
import { deviceOf, isBot, normalizeVisit } from "@/lib/analytics/visit";
import {
  lineFingerprint,
  matchStatement,
  parseAmount,
  parseDate,
  parseStatement,
  type AwaitingOrder,
} from "@/lib/admin/statement";

describe("lecture du relevé bancaire", () => {
  it("lit les montants à la française", () => {
    expect(parseAmount("1 350,00")).toBe(135000);
    expect(parseAmount("+460,5")).toBe(46050);
    expect(parseAmount("1.350,00 €")).toBe(135000);
    expect(parseAmount("1,350.00")).toBe(135000);
    expect(parseAmount("-12,30")).toBe(-1230);
    expect(parseAmount("")).toBeNull();
  });

  it("lit les dates", () => {
    expect(parseDate("05/12/2026")).toBe("2026-12-05");
    expect(parseDate("5/12/26")).toBe("2026-12-05");
    expect(parseDate("2026-12-05")).toBe("2026-12-05");
    expect(parseDate("31/02/2026")).toBeNull();
  });

  it("repère l'en-tête, ignore les débits et distingue deux virements identiques", () => {
    const csv = [
      "Compte courant n° 123",
      "",
      "Date opération;Date valeur;Libellé;Débit;Crédit",
      '04/12/2026;04/12/2026;"PRLV SEPA EDF";-45,20;',
      "05/12/2026;05/12/2026;VIR SEPA DUPONT JEAN REF AE2600014;;460,00",
      "05/12/2026;05/12/2026;VIR INST MARTIN;;100,00",
      "05/12/2026;05/12/2026;VIR INST MARTIN;;100,00",
    ].join("\r\n");
    const { lines, error } = parseStatement(csv);
    expect(error).toBeUndefined();
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatchObject({ date: "2026-12-05", amountCents: 46000, occurrence: 1 });
    expect(lines[2]!.occurrence).toBe(2);
    expect(lineFingerprint(lines[1]!)).not.toBe(lineFingerprint(lines[2]!));
  });

  it("accepte une colonne Montant signée séparée par des virgules", () => {
    const { lines } = parseStatement(
      'Date,Description,Amount\n2026-12-05,"VIR AE-26-00014",460.00\n2026-12-05,CB,-10.00',
    );
    expect(lines).toEqual([
      expect.objectContaining({ amountCents: 46000, label: "VIR AE-26-00014" }),
    ]);
  });

  it("signale un fichier sans en-tête reconnu", () => {
    expect(parseStatement("a;b;c\n1;2;3").error).toMatch(/En-tête introuvable/);
  });
});

describe("rapprochement", () => {
  const orders: AwaitingOrder[] = [
    {
      id: "o1",
      number: "AE-26-00014",
      payment_reference: "AE2600014",
      total_cents: 46000,
      amount_received_cents: 0,
      name: "Jean Dupont",
    },
    {
      id: "o2",
      number: "AE-26-00015",
      payment_reference: "AE2600015",
      total_cents: 100000,
      amount_received_cents: 40000,
      name: "Marie Martin",
    },
  ];
  const line = (label: string, amountCents: number) => ({
    row: 1,
    date: "2026-12-05",
    label,
    amountCents,
    occurrence: 1,
  });

  it("rapproche par référence (même écrite avec tirets ou espaces) et montant", () => {
    const [a, b, c] = matchStatement(
      [
        line("VIR DUPONT AE 26 00014", 46000),
        line("VIR AE-26-00015", 30000),
        line("VIR M MARTIN", 60000),
      ],
      orders,
    );
    expect(a).toMatchObject({ match: "exact", order: { id: "o1" } });
    expect(b).toMatchObject({ match: "reference", order: { id: "o2" } });
    // Reste dû de la commande 2 : 1 000 € − 400 € = 600 €.
    expect(c).toMatchObject({ match: "amount", order: { id: "o2" } });
  });

  it("ne propose rien quand rien ne correspond", () => {
    expect(matchStatement([line("VIR INCONNU", 12345)], orders)[0]).toMatchObject({
      match: "none",
      order: null,
    });
  });
});

describe("mesure d'audience", () => {
  const chrome =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
  const iphone =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";

  it("écarte les robots", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(
      true,
    );
    expect(isBot("")).toBe(true);
    expect(isBot(chrome)).toBe(false);
  });

  it("reconnaît le type d'appareil", () => {
    expect(deviceOf(chrome)).toBe("desktop");
    expect(deviceOf(iphone)).toBe("mobile");
    expect(deviceOf("Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)")).toBe("tablet");
  });

  it("normalise la visite : chemin, œuvre, provenance externe et utm", () => {
    expect(
      normalizeVisit(
        {
          url: "/oeuvres/bleu-nuit?utm_source=instagram&utm_campaign=noel",
          referrer: "https://www.instagram.com/x",
          ua: iphone,
        },
        "art-eclat.fr",
      ),
    ).toEqual({
      path: "/oeuvres/bleu-nuit",
      artworkSlug: "bleu-nuit",
      referrer_host: "instagram.com",
      utm_source: "instagram",
      utm_medium: null,
      utm_campaign: "noel",
      device: "mobile",
    });
    expect(
      normalizeVisit(
        { url: "/", referrer: "https://art-eclat.fr/collections", ua: chrome },
        "art-eclat.fr",
      )?.referrer_host,
    ).toBeNull();
  });

  it("ne compte ni l'administration, ni l'espace client, ni les commandes", () => {
    for (const url of [
      "/admin",
      "/bif/commandes",
      "/compte/commandes",
      "/commande/confirmation/AE-26-00014?t=secret",
      "/api/vue",
    ]) {
      expect(normalizeVisit({ url, referrer: "", ua: chrome }, "art-eclat.fr")).toBeNull();
    }
    expect(normalizeVisit({ url: 42, referrer: "", ua: chrome }, "art-eclat.fr")).toBeNull();
  });
});
