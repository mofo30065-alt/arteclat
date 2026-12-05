"use client";

import { useSyncExternalStore } from "react";
import { track } from "@/lib/analytics/gtag";

/**
 * Panier gardé dans le navigateur (spec 12.3) : œuvre, format de tirage éventuel, quantité.
 * Aucun prix n'est stocké ici : il est toujours relu côté serveur (`getCartLines`), et la
 * commande le recalcule. Stockage protégé : navigation privée ou stockage bloqué → mémoire.
 */

export type CartItem = { slug: string; variantId: string | null; qty: number };

const KEY = "ae:panier";
const OPEN_EVENT = "ae:open-cart";
const MAX_LINES = 30;
const EMPTY: CartItem[] = [];

const listeners = new Set<() => void>();
let snapshot: { raw: string | null; value: CartItem[] } | null = null;
/** Copie en mémoire quand le stockage est indisponible. */
let memory: CartItem[] | null = null;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function isItem(x: unknown): x is CartItem {
  const i = x as CartItem;
  return (
    typeof i === "object" &&
    i !== null &&
    typeof i.slug === "string" &&
    (i.variantId === null || typeof i.variantId === "string") &&
    Number.isInteger(i.qty) &&
    i.qty > 0
  );
}

function read(): CartItem[] {
  if (memory) return memory;
  const raw = readRaw();
  if (snapshot && snapshot.raw === raw) return snapshot.value;
  let value: CartItem[] = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) value = parsed.filter(isItem).slice(0, MAX_LINES);
  } catch {
    value = EMPTY;
  }
  snapshot = { raw, value };
  return value;
}

function write(value: CartItem[]) {
  const next = value.slice(0, MAX_LINES);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
    memory = null;
  } catch {
    memory = next;
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const sameLine = (
  a: Pick<CartItem, "slug" | "variantId">,
  b: Pick<CartItem, "slug" | "variantId">,
) => a.slug === b.slug && a.variantId === b.variantId;

/** Ajoute une œuvre ; une ligne identique voit sa quantité augmenter, dans la limite `max`. */
export function addToCart(item: CartItem, max: number) {
  track("add_to_cart", {
    currency: "EUR",
    items: [{ item_id: item.slug, item_variant: item.variantId ?? undefined, quantity: item.qty }],
  });
  const list = read();
  const existing = list.find((l) => sameLine(l, item));
  if (existing) {
    write(list.map((l) => (l === existing ? { ...l, qty: Math.min(max, l.qty + item.qty) } : l)));
  } else {
    write([...list, { ...item, qty: Math.min(max, item.qty) }]);
  }
}

export function setCartQty(line: Pick<CartItem, "slug" | "variantId">, qty: number) {
  write(read().map((l) => (sameLine(l, line) ? { ...l, qty: Math.max(1, qty) } : l)));
}

export function removeFromCart(line: Pick<CartItem, "slug" | "variantId">) {
  write(read().filter((l) => !sameLine(l, line)));
}

/** Ouvre le tiroir panier (écouté par l'en-tête). */
export function openCart() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenCart(handler: () => void) {
  window.addEventListener(OPEN_EVENT, handler);
  return () => window.removeEventListener(OPEN_EVENT, handler);
}

/** Vide le panier (après la commande, sur la page de confirmation). */
export function clearCart() {
  write([]);
  setCartNote("");
}

// ---------------------------------------------------------------------------
// Note de commande (« Ajouter une note », spec 12.3), transmise au checkout.
// ---------------------------------------------------------------------------

const NOTE_KEY = "ae:panier-note";
const noteListeners = new Set<() => void>();
let noteMemory: string | null = null;

function readNote(): string {
  if (noteMemory !== null) return noteMemory;
  try {
    return window.localStorage.getItem(NOTE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setCartNote(note: string) {
  const value = note.slice(0, 1000);
  try {
    if (value) window.localStorage.setItem(NOTE_KEY, value);
    else window.localStorage.removeItem(NOTE_KEY);
    noteMemory = null;
  } catch {
    noteMemory = value;
  }
  noteListeners.forEach((l) => l());
}

export function useCartNote(): string {
  return useSyncExternalStore(
    (l) => {
      noteListeners.add(l);
      return () => noteListeners.delete(l);
    },
    readNote,
    () => "",
  );
}
