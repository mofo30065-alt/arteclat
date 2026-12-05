import "server-only";

import { getPublicSettings } from "@/lib/site/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { tagIds } from "./ids";
import type { OrderMarketing } from "./marketing";

const PAID = new Set(["paid", "preparing", "shipped", "delivered"]);

/**
 * Conversion principale (20.4) : événement GA4 `purchase` envoyé côté serveur (Measurement
 * Protocol) quand l'admin confirme le paiement complet, avec le numéro de commande comme
 * identifiant de transaction. Seulement si l'acheteur avait accepté la mesure d'audience
 * (identifiant client GA4 enregistré à la commande). Envoyé une seule fois.
 */
export async function sendPurchaseIfPaid(orderId: string): Promise<boolean> {
  const secret = process.env.GA_API_SECRET;
  if (!secret) return false;
  const { ga4 } = tagIds(await getPublicSettings());
  if (!ga4) return false;

  const db = createAdminClient();
  const { data: o } = await db
    .from("orders")
    .select(
      "number, status, total_cents, shipping_cents, marketing, order_items ( quantity, unit_price_cents, artworks ( slug, title ) )",
    )
    .eq("id", orderId)
    .maybeSingle();
  const m = (o?.marketing ?? null) as (OrderMarketing & { ga_purchase_sent_at?: string }) | null;
  if (!o || !PAID.has(o.status) || !m?.ga_client_id || m.ga_purchase_sent_at) return false;

  const body = {
    client_id: m.ga_client_id,
    events: [
      {
        name: "purchase",
        params: {
          transaction_id: o.number,
          currency: "EUR",
          value: o.total_cents / 100,
          shipping: o.shipping_cents / 100,
          items: o.order_items.map((i) => ({
            item_id: i.artworks?.slug ?? undefined,
            item_name: i.artworks?.title ?? undefined,
            price: i.unit_price_cents / 100,
            quantity: i.quantity,
          })),
        },
      },
    ],
  };
  try {
    const res = await fetch(
      `https://www.google-analytics.com/mp/collect?${new URLSearchParams({ measurement_id: ga4, api_secret: secret })}`,
      { method: "POST", body: JSON.stringify(body), signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    console.error("GA4 purchase non envoyé :", e);
    return false;
  }
  await db
    .from("orders")
    .update({ marketing: { ...m, ga_purchase_sent_at: new Date().toISOString() } })
    .eq("id", orderId);
  return true;
}
