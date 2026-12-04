/**
 * Test de recette 22.4 (critère d'acceptation phase 7) : 10 appels simultanés de `create_order`
 * sur la même pièce unique → 1 seule commande, 9 refus « plus disponible ». La commande créée
 * est ensuite annulée (l'œuvre redevient disponible) puis supprimée.
 * Lancement : npm run test:db (lit .env.local).
 */
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

/** Œuvres utilisées par les tests de bout en bout : on n'y touche pas. */
const FIXTURES = [
  "masque-a-gaz-miss-fuck",
  "cafeinoman-seconde-edition-samsofy",
  "a-few-perfect-waves-atsuko-ishii",
];

describe.skipIf(!url || !key)("create_order : concurrence sur une pièce unique", () => {
  const db = createClient<Database>(url!, key!, { auth: { persistSession: false } });
  const created: string[] = [];

  afterAll(async () => {
    for (const id of created) {
      await db.rpc("cancel_order", { p_order_id: id, p_reason: "test" });
      await db.from("email_outbox").delete().eq("order_id", id);
      await db.from("orders").delete().eq("id", id);
    }
  });

  it("une seule commande réussit sur 10 appels parallèles", async () => {
    const { data: candidates, error } = await db
      .from("artworks")
      .select("id, slug, price_cents")
      .eq("status", "available")
      .eq("kind", "unique")
      .not("published_at", "is", null)
      .order("slug", { ascending: false })
      .limit(10);
    expect(error).toBeNull();
    const artwork = candidates!.find((a) => !FIXTURES.includes(a.slug));
    expect(artwork, "aucune pièce unique disponible pour le test").toBeDefined();

    const call = (i: number) =>
      db.rpc("create_order", {
        p_cart: [{ artwork_id: artwork!.id, variant_id: null, quantity: 1 }],
        p_customer: {
          email: `test+concurrence${i}@example.com`,
          phone: "+33600000000",
          first_name: "Test",
          last_name: `Concurrence ${i}`,
        },
        p_shipping: {
          first_name: "Test",
          last_name: `Concurrence ${i}`,
          line1: "1 rue du Test",
          line2: null,
          postal_code: "75001",
          city: "Paris",
          country: "FR",
        },
        p_billing: null,
        p_meta: { accepted_terms: true, terms_version: "test", payment_method: "virement" },
      });

    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => call(i)));
    const ok = results.filter((r) => !r.error && r.data);
    ok.forEach((r) => created.push(r.data!.id));
    const refused = results.filter((r) => r.error);

    expect(ok).toHaveLength(1);
    expect(refused).toHaveLength(9);
    for (const r of refused) expect(r.error!.message).toContain("artwork_unavailable");

    // Le prix vient de la base, jamais du client (22.5).
    const order = ok[0]!.data!;
    expect(order.subtotal_cents).toBe(artwork!.price_cents);
    expect(order.status).toBe("pending_payment");
    expect(order.payment_reference).toMatch(/^AE\d{7,}$/);

    const { data: after } = await db
      .from("artworks")
      .select("status, reserved_order_id")
      .eq("id", artwork!.id)
      .single();
    expect(after).toMatchObject({ status: "reserved", reserved_order_id: order.id });
  });
});
