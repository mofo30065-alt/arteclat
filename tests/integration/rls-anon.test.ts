/**
 * Test d'intégration (critère d'acceptation phase 1) : via l'API Supabase avec la clé publique,
 * un visiteur anonyme ne lit ni les commandes ni les paramètres privés, et ne peut appeler
 * aucune fonction réservée au serveur ou à l'admin.
 * Lancement : npm run test:db (lit .env.local).
 */
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

describe.skipIf(!url || !key)("RLS : visiteur anonyme", () => {
  const anon = createClient<Database>(url!, key!, { auth: { persistSession: false } });

  it.each([
    "orders",
    "order_items",
    "order_events",
    "order_notes",
    "payments",
    "withdrawals",
    "settings",
    "audit_log",
    "page_views",
    "email_outbox",
    "newsletter_subscribers",
    "gift_cards",
    "profiles",
  ] as const)("ne lit aucune ligne de %s", async (table) => {
    const { data } = await anon.from(table).select("*").limit(1);
    expect(data ?? []).toHaveLength(0);
  });

  it("lit les paramètres publics, sans la partie privée", async () => {
    const { data, error } = await anon.rpc("public_settings");
    expect(error).toBeNull();
    const settings = data as Record<string, unknown>;
    expect(settings).not.toHaveProperty("private");
    expect(settings).toHaveProperty("bank.iban");
  });

  it("ne voit que les sections d'accueil activées (phase 6 : désactiver une section la masque)", async () => {
    const { data, error } = await anon.from("home_sections").select("type, enabled");
    expect(error).toBeNull();
    expect(data?.length).toBeGreaterThan(0);
    expect(data?.every((s) => s.enabled)).toBe(true);
    // « instagram » et « reviews » sont désactivées au lancement (8.15, 8.16).
    expect(data?.map((s) => s.type)).not.toContain("reviews");
  });

  it("lit les 5 catalogues", async () => {
    const { data } = await anon.from("categories").select("slug").eq("kind", "catalogue");
    expect(data?.map((c) => c.slug).sort()).toEqual(
      ["dessin-sur-papier", "editions-art", "photo", "sculpture", "tableaux-contemporains"].sort(),
    );
  });

  it.each([
    ["create_order", { p_cart: [], p_customer: {}, p_shipping: {}, p_billing: null, p_meta: {} }],
    ["process_reservations", {}],
    [
      "update_bank_details",
      {
        p_actor: "00000000-0000-0000-0000-000000000000",
        p_account_holder: "X",
        p_iban: "FR7630006000011234567890189",
        p_iban_confirmation: "FR7630006000011234567890189",
        p_bic: "AGRIFRPPXXX",
        p_bank_name: "X",
      },
    ],
    ["update_settings", { p_patch: { shop: { shipping_cents: 0 } } }],
    [
      "confirm_payment",
      {
        p_order_id: "00000000-0000-0000-0000-000000000000",
        p_amount_cents: 1,
        p_received_on: "2026-12-04",
      },
    ],
    // Phase 9 : fonctions du back-office.
    ["admin_visit_stats", { p_days: 30 }],
    ["admin_customers", { p_limit: 10 }],
    ["admin_mark_artwork_sold", { p_artwork_id: "00000000-0000-0000-0000-000000000000" }],
    ["admin_release_artwork", { p_artwork_id: "00000000-0000-0000-0000-000000000000" }],
    [
      "confirm_statement_payment",
      {
        p_order_id: "00000000-0000-0000-0000-000000000000",
        p_amount_cents: 1,
        p_received_on: "2026-12-04",
        p_line_key: "x".repeat(64),
      },
    ],
  ] as const)("ne peut pas appeler %s", async (fn, args) => {
    // @ts-expect-error -- appel volontairement non typé pour tester le refus
    const { error } = await anon.rpc(fn, args);
    expect(error).not.toBeNull();
  });
});
