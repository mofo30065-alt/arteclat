"use server";

import { z } from "zod";
import { getArtwork } from "@/lib/catalog/artwork";
import { createAdminClient } from "@/lib/supabase/admin";

export type AlertState =
  | { status: "idle" }
  | { status: "success"; email: string }
  | { status: "error"; message: string; email?: string };

const email = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254));
const INVALID = "Cette adresse e-mail ne semble pas valide.";
const FAILED = "Votre demande n'a pas pu être enregistrée. Réessayez dans un instant.";

/**
 * « Être prévenu si elle se libère » (10.1, point 6) : alerte e-mail quand une œuvre réservée
 * revient en vente. L'e-mail part au moment de l'annulation de la commande (`process_reservations`).
 * Écriture par le serveur uniquement (table réservée, RLS).
 */
export async function requestAvailabilityAlert(
  _prev: AlertState,
  formData: FormData,
): Promise<AlertState> {
  const raw = String(formData.get("email") ?? "");
  // Champ piège invisible : un robot le remplit, un humain non.
  if (formData.get("website")) return { status: "success", email: raw };
  const parsed = email.safeParse(raw);
  if (!parsed.success) return { status: "error", message: INVALID, email: raw };

  const artwork = await getArtwork(String(formData.get("slug") ?? ""));
  if (!artwork) return { status: "error", message: FAILED, email: raw };

  const { error } = await createAdminClient()
    .from("availability_alerts")
    .upsert(
      { email: parsed.data, artwork_id: artwork.id, notified_at: null },
      { onConflict: "email,artwork_id" },
    );
  if (error) {
    console.error("Alerte de disponibilité impossible :", error.message);
    return { status: "error", message: FAILED, email: raw };
  }
  return { status: "success", email: parsed.data };
}

/**
 * Bouton « Suivre » (10.1, point 1) : alerte e-mail quand l'artiste publie une nouvelle œuvre.
 * Sans compte, on demande l'adresse ; l'abonnement se résilie depuis chaque e-mail.
 */
export async function followArtist(_prev: AlertState, formData: FormData): Promise<AlertState> {
  const raw = String(formData.get("email") ?? "");
  if (formData.get("website")) return { status: "success", email: raw };
  const parsed = email.safeParse(raw);
  if (!parsed.success) return { status: "error", message: INVALID, email: raw };

  const artwork = await getArtwork(String(formData.get("slug") ?? ""));
  if (!artwork) return { status: "error", message: FAILED, email: raw };

  const { error } = await createAdminClient()
    .from("artist_follows")
    .upsert(
      { email: parsed.data, artist_id: artwork.artist.id },
      { onConflict: "email,artist_id", ignoreDuplicates: true },
    );
  if (error) {
    console.error("Abonnement à l'artiste impossible :", error.message);
    return { status: "error", message: FAILED, email: raw };
  }
  return { status: "success", email: parsed.data };
}
