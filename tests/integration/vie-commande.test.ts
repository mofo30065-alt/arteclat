/**
 * Critères d'acceptation de la phase 8, contre la base :
 * - en avançant l'horloge : relance à 48 h, puis la veille de l'échéance, puis annulation et
 *   remise en vente (avec l'alerte « de nouveau disponible ») ; chaque e-mail une seule fois ;
 * - confirmation de paiement (partiel puis complet) → facture numérotée sans trou ;
 * - expédition, livraison (demande d'avis à J+7), remboursement avec remise en vente ;
 * - rétractation → accusé de réception horodaté.
 *
 * L'horloge est avancée en reculant les dates de la seule commande de test (les autres commandes
 * de la base ne sont pas touchées). Le compteur de factures est remis à sa valeur de départ à la
 * fin : les vraies factures ne gardent aucun trou.
 * Lancement : npm run test:db (lit .env.local).
 */
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

/** Œuvres utilisées par les tests de bout en bout : on n'y touche pas. */
const FIXTURES = [
  "masque-a-gaz-miss-fuck",
  "cafeinoman-seconde-edition-samsofy",
  "a-few-perfect-waves-atsuko-ishii",
];

const HOUR = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();

describe.skipIf(!url || !key)("vie de la commande", () => {
  const db = createClient<Database>(url!, key!, { auth: { persistSession: false } });
  const tag = `vie${Date.now()}`;
  const alertEmail = `test+${tag}-alerte@example.com`;
  const created: string[] = [];
  let artworks: { id: string; slug: string }[] = [];
  let invoiceCounterBefore: number | null = null;
  let invoicesIssued = 0;

  async function createOrder(artworkId: string, i: number) {
    const { data, error } = await db.rpc("create_order", {
      p_cart: [{ artwork_id: artworkId, variant_id: null, quantity: 1 }],
      p_customer: {
        email: `test+${tag}-${i}@example.com`,
        phone: "+33600000000",
        first_name: "Test",
        last_name: `Vie ${i}`,
      },
      p_shipping: {
        first_name: "Test",
        last_name: `Vie ${i}`,
        line1: "1 rue du Test",
        line2: null,
        postal_code: "75001",
        city: "Paris",
        country: "FR",
      },
      p_billing: null,
      p_meta: { accepted_terms: true, terms_version: "test", payment_method: "virement" },
    });
    expect(error).toBeNull();
    created.push(data!.id);
    return data!;
  }

  async function outbox(orderId: string) {
    const { data } = await db
      .from("email_outbox")
      .select("template, dedupe_key, data, send_after")
      .eq("order_id", orderId);
    return data ?? [];
  }

  const count = (rows: { template: string }[], template: string) =>
    rows.filter((r) => r.template === template).length;

  async function order(id: string) {
    const { data } = await db.from("orders").select("*").eq("id", id).single();
    return data!;
  }

  async function artworkStatus(id: string) {
    const { data } = await db
      .from("artworks")
      .select("status, reserved_order_id")
      .eq("id", id)
      .single();
    return data!;
  }

  beforeAll(async () => {
    const { data } = await db
      .from("artworks")
      .select("id, slug")
      .eq("status", "available")
      .eq("kind", "unique")
      .not("published_at", "is", null)
      .order("slug", { ascending: true })
      .limit(10);
    artworks = (data ?? []).filter((a) => !FIXTURES.includes(a.slug)).slice(0, 3);
    const { data: counter } = await db
      .from("counters")
      .select("value")
      .eq("name", "invoice")
      .maybeSingle();
    invoiceCounterBefore = counter ? Number(counter.value) : null;
  });

  afterAll(async () => {
    for (const id of created) {
      await db.rpc("cancel_order", { p_order_id: id, p_reason: "test" });
      await db.from("email_outbox").delete().eq("order_id", id);
      await db.from("payments").delete().eq("order_id", id);
      await db.from("withdrawals").delete().eq("order_id", id);
      await db.from("audit_log").delete().eq("entity", "orders").eq("entity_id", id);
      await db.from("orders").delete().eq("id", id);
    }
    // Œuvres remises en vente telles qu'avant le test.
    for (const a of artworks) {
      await db
        .from("artworks")
        .update({ status: "available", reserved_until: null, reserved_order_id: null })
        .eq("id", a.id);
    }
    await db.from("email_outbox").delete().eq("to_email", alertEmail);
    await db.from("availability_alerts").delete().eq("email", alertEmail);
    // Compteur de factures rendu, seulement si personne n'a facturé entre-temps.
    if (invoicesIssued > 0 && invoiceCounterBefore !== null) {
      await db
        .from("counters")
        .update({ value: invoiceCounterBefore })
        .eq("name", "invoice")
        .eq("value", invoiceCounterBefore + invoicesIssued);
    } else if (invoicesIssued > 0) {
      await db.from("counters").delete().eq("name", "invoice").eq("value", invoicesIssued);
    }
  });

  it("relance à 48 h, puis la veille, puis annulation et remise en vente", async () => {
    expect(artworks.length, "il faut 3 pièces uniques disponibles").toBe(3);
    const art = artworks[0]!;
    await db.from("availability_alerts").insert({ email: alertEmail, artwork_id: art.id });
    const o = await createOrder(art.id, 0);
    const now = Date.now();

    // Rien à faire juste après la commande.
    await db.rpc("process_reservations", {});
    expect(count(await outbox(o.id), "payment_reminder")).toBe(0);

    // + 49 h : la relance part, une seule fois.
    await db
      .from("orders")
      .update({ created_at: iso(now - 49 * HOUR), reserved_until: iso(now + 72 * HOUR) })
      .eq("id", o.id);
    await db.rpc("process_reservations", {});
    await db.rpc("process_reservations", {});
    let mails = await outbox(o.id);
    expect(count(mails, "payment_reminder")).toBe(1);
    expect(count(mails, "reservation_last_day")).toBe(0);
    expect((await order(o.id)).reminder_48h_sent_at).not.toBeNull();

    // Veille de l'échéance : rappel « dernier jour », une seule fois.
    await db
      .from("orders")
      .update({ reserved_until: iso(now + 12 * HOUR) })
      .eq("id", o.id);
    await db.rpc("process_reservations", {});
    await db.rpc("process_reservations", {});
    mails = await outbox(o.id);
    expect(count(mails, "reservation_last_day")).toBe(1);
    expect(count(mails, "payment_reminder")).toBe(1);
    expect((await order(o.id)).status).toBe("pending_payment");

    // Échéance dépassée : commande annulée, œuvre remise en vente, alerte envoyée.
    await db
      .from("orders")
      .update({ reserved_until: iso(now - 60_000) })
      .eq("id", o.id);
    await db.rpc("process_reservations", {});
    const after = await order(o.id);
    expect(after.status).toBe("cancelled");
    expect(after.cancel_reason).toBe("expired");
    expect(await artworkStatus(art.id)).toEqual({ status: "available", reserved_order_id: null });
    mails = await outbox(o.id);
    expect(count(mails, "reservation_expired")).toBe(1);
    const { data: alert } = await db
      .from("email_outbox")
      .select("template, data")
      .eq("to_email", alertEmail);
    expect(alert).toHaveLength(1);
    expect(alert![0]!.template).toBe("artwork_available");
  });

  it("paiement partiel puis complet, factures numérotées sans trou, expédition, livraison, remboursement", async () => {
    const a = await createOrder(artworks[1]!.id, 1);
    const b = await createOrder(artworks[2]!.id, 2);
    const today = new Date().toISOString().slice(0, 10);

    // Paiement partiel : réservation prolongée, e-mail 8, pas de facture.
    const half = Math.floor(a.total_cents / 2);
    const { data: partial, error: e1 } = await db.rpc("confirm_payment", {
      p_order_id: a.id,
      p_amount_cents: half,
      p_received_on: today,
    });
    expect(e1).toBeNull();
    expect(partial!.status).toBe("payment_partial");
    expect(partial!.invoice_number).toBeNull();
    expect(new Date(partial!.reserved_until!).getTime()).toBeGreaterThan(
      new Date(a.reserved_until!).getTime(),
    );
    expect(count(await outbox(a.id), "payment_partial")).toBe(1);

    // Solde, puis la seconde commande : numéros de facture consécutifs.
    const { data: paidA } = await db.rpc("confirm_payment", {
      p_order_id: a.id,
      p_amount_cents: a.total_cents - half,
      p_received_on: today,
    });
    invoicesIssued++;
    const { data: paidB } = await db.rpc("confirm_payment", {
      p_order_id: b.id,
      p_amount_cents: b.total_cents,
      p_received_on: today,
    });
    invoicesIssued++;
    expect(paidA!.status).toBe("paid");
    expect(paidB!.status).toBe("paid");
    const n = (s: string | null) => Number(s!.replace(/^FA-/, ""));
    expect(paidA!.invoice_number).toMatch(/^FA-\d{6}$/);
    expect(n(paidB!.invoice_number)).toBe(n(paidA!.invoice_number) + 1);
    if (invoiceCounterBefore !== null) {
      expect(n(paidA!.invoice_number)).toBe(invoiceCounterBefore + 1);
    }
    expect((await artworkStatus(artworks[1]!.id)).status).toBe("sold");
    expect(count(await outbox(a.id), "payment_received")).toBe(1);

    // Une commande payée ne se paie pas deux fois.
    const { error: twice } = await db.rpc("confirm_payment", {
      p_order_id: a.id,
      p_amount_cents: 100,
      p_received_on: today,
    });
    expect(twice!.message).toContain("order_not_awaiting_payment");

    // Expédition : le numéro de suivi est obligatoire.
    const { error: noTracking } = await db.rpc("ship_order", {
      p_order_id: a.id,
      p_carrier: "Colissimo",
      p_tracking_number: " ",
    });
    expect(noTracking!.message).toContain("missing_tracking");
    const { data: shipped } = await db.rpc("ship_order", {
      p_order_id: a.id,
      p_carrier: "Colissimo",
      p_tracking_number: "6A12345678901",
      p_tracking_url: "https://www.laposte.fr/outils/suivre-vos-envois?code=6A12345678901",
    });
    expect(shipped!.status).toBe("shipped");
    expect(count(await outbox(a.id), "order_shipped")).toBe(1);

    // Livraison : la demande d'avis part 7 jours plus tard.
    const { data: delivered } = await db.rpc("mark_order_delivered", {
      p_order_id: a.id,
      p_delivered_on: today,
    });
    expect(delivered!.status).toBe("delivered");
    const review = (await outbox(a.id)).find((r) => r.template === "delivered_review")!;
    const delay =
      new Date(review.send_after).getTime() - new Date(delivered!.delivered_at!).getTime();
    expect(delay).toBe(7 * 24 * HOUR);

    // Remboursement total avec remise en vente : commande remboursée, œuvre disponible.
    const { error: tooMuch } = await db.rpc("refund_order", {
      p_order_id: a.id,
      p_amount_cents: a.total_cents + 1,
    });
    expect(tooMuch!.message).toContain("refund_exceeds_received");
    const { data: refunded } = await db.rpc("refund_order", {
      p_order_id: a.id,
      p_amount_cents: a.total_cents,
      p_restock: true,
    });
    expect(refunded!.status).toBe("refunded");
    expect(refunded!.refunded_cents).toBe(a.total_cents);
    expect((await artworkStatus(artworks[1]!.id)).status).toBe("available");
    expect(count(await outbox(a.id), "refund_done")).toBe(1);
  });

  it("rétractation : accusé de réception horodaté, puis remboursement sur l'IBAN indiqué", async () => {
    const b = await order(created[2]!);
    expect(b.status).toBe("paid");
    const before = Date.now();

    const { data, error } = await db.rpc("request_withdrawal", {
      p_order_number: b.number.toLowerCase(),
      p_email: b.email.toUpperCase(),
      p_first_name: "Test",
      p_last_name: "Vie 2",
      p_iban: "fr76 3000 6000 0112 3456 7890 189",
    });
    expect(error).toBeNull();
    const ack = data as {
      withdrawal_id: string;
      status: string;
      declaration: string;
      created_at: string;
    };
    expect(ack.status).toBe("withdrawal_requested");
    expect(ack.declaration).toContain(
      `rétractation du contrat portant sur la commande ${b.number}`,
    );
    expect(new Date(ack.created_at).getTime()).toBeGreaterThan(before - 60_000);

    const { data: w } = await db
      .from("withdrawals")
      .select("acknowledged_at, iban, declaration")
      .eq("id", ack.withdrawal_id)
      .single();
    expect(w!.acknowledged_at).not.toBeNull();
    expect(w!.iban).toBe("FR7630006000011234567890189");
    const mails = await outbox(b.id);
    expect(count(mails, "withdrawal_ack")).toBe(1);
    expect(count(mails, "admin_withdrawal")).toBe(1);

    // Une seconde rétractation est refusée.
    const { error: again } = await db.rpc("request_withdrawal", {
      p_order_number: b.number,
      p_email: b.email,
      p_first_name: "Test",
      p_last_name: "Vie 2",
    });
    expect(again!.message).toContain("withdrawal_not_applicable");

    // Remboursement : l'e-mail 11 porte l'IBAN masqué.
    const { data: refunded } = await db.rpc("refund_order", {
      p_order_id: b.id,
      p_amount_cents: b.total_cents,
      p_restock: true,
    });
    expect(refunded!.status).toBe("refunded");
    const refund = (await outbox(b.id)).find((r) => r.template === "refund_done")!;
    expect((refund.data as { iban_masked: string }).iban_masked).toMatch(/^FR76.*189$/);
    expect((refund.data as { iban_masked: string }).iban_masked).not.toContain("3000");
  });
});
