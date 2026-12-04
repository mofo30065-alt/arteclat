import "server-only";

import { createClient } from "@/lib/supabase/server";

export type MyOrder = {
  id: string;
  number: string;
  status: string;
  total_cents: number;
  reserved_until: string;
  created_at: string;
  lines: { title: string; artist: string; image_path: string | null }[];
};

/** Commandes du client connecté (RLS : uniquement les siennes), les plus récentes d'abord. */
export async function myOrders(): Promise<MyOrder[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, number, status, total_cents, reserved_until, created_at, order_items ( snapshot )")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Lecture des commandes impossible : ${error.message}`);
  return data.map((o) => ({
    id: o.id,
    number: o.number,
    status: o.status,
    total_cents: o.total_cents,
    reserved_until: o.reserved_until,
    created_at: o.created_at,
    lines: o.order_items.map((i) => {
      const s = (i.snapshot ?? {}) as Record<string, unknown>;
      return {
        title: typeof s.title === "string" ? s.title : "Œuvre",
        artist: typeof s.artist === "string" ? s.artist : "",
        image_path: typeof s.image_path === "string" ? s.image_path : null,
      };
    }),
  }));
}

/** Libellés des statuts côté client (spec 15). */
export const STATUS_LABELS: Record<string, string> = {
  pending_payment: "En attente de virement",
  payment_partial: "Paiement partiel reçu",
  paid: "Payée",
  preparing: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
  withdrawal_requested: "Rétractation en cours",
  refunded: "Remboursée",
};
