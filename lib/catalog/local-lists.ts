"use client";

import { useSyncExternalStore } from "react";
import { track } from "@/lib/analytics/gtag";

/**
 * Listes gardées dans le navigateur du visiteur (slugs d'œuvres) :
 * - favoris (spec 11.3), synchronisés avec `wishlists` une fois connecté (phase 8) ;
 * - œuvres récemment consultées (9.2), alimentées par la fiche œuvre (phase 5) ;
 * - artistes suivis depuis ce navigateur (bouton « Suivre » de la fiche, 10.1).
 * Lecture et écriture protégées : navigation privée, stockage bloqué ou plein → liste vide.
 */

type ListName = "favorites" | "recent" | "follows";

const KEYS: Record<ListName, string> = {
  favorites: "ae:favoris",
  recent: "ae:recemment-vus",
  follows: "ae:artistes-suivis",
};
const LIMITS: Record<ListName, number> = { favorites: 200, recent: 12, follows: 100 };
const EMPTY: string[] = [];

const listeners = new Set<() => void>();
const snapshots = new Map<ListName, { raw: string | null; value: string[] }>();

function readRaw(name: ListName): string | null {
  try {
    return window.localStorage.getItem(KEYS[name]);
  } catch {
    return null;
  }
}

function read(name: ListName): string[] {
  const raw = readRaw(name);
  const cached = snapshots.get(name);
  if (cached && cached.raw === raw) return cached.value;
  let value: string[] = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) value = parsed.filter((s): s is string => typeof s === "string");
  } catch {
    value = EMPTY;
  }
  snapshots.set(name, { raw, value });
  return value;
}

function write(name: ListName, value: string[]) {
  try {
    window.localStorage.setItem(KEYS[name], JSON.stringify(value.slice(0, LIMITS[name])));
  } catch {
    // Stockage indisponible : la liste reste valable pour la page en cours seulement.
    snapshots.set(name, { raw: readRaw(name), value });
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || Object.values(KEYS).includes(e.key)) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLocalList(name: ListName): string[] {
  return useSyncExternalStore(
    subscribe,
    () => read(name),
    () => EMPTY,
  );
}

export function toggleFavorite(slug: string): boolean {
  const list = read("favorites");
  const has = list.includes(slug);
  write("favorites", has ? list.filter((s) => s !== slug) : [slug, ...list]);
  if (!has) track("add_to_wishlist", { items: [{ item_id: slug }] });
  return !has;
}

export function removeFavorite(slug: string) {
  write(
    "favorites",
    read("favorites").filter((s) => s !== slug),
  );
}

/** Appelé à chaque visite d'une fiche œuvre : l'œuvre passe en tête de l'historique. */
export function rememberViewed(slug: string) {
  write("recent", [slug, ...read("recent").filter((s) => s !== slug)]);
}

/** Artiste suivi depuis ce navigateur (l'abonnement lui-même est enregistré côté serveur). */
export function rememberFollow(artistSlug: string) {
  write("follows", [artistSlug, ...read("follows").filter((s) => s !== artistSlug)]);
}
