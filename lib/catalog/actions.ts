"use server";

import type { ProductCardData } from "@/components/catalog/ProductCard";
import { toCardData } from "./card";
import { getCatalog } from "./data";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Cartes des œuvres d'une liste locale (favoris, récemment consultées), dans l'ordre demandé.
 * Lecture publique uniquement ; les slugs inconnus (œuvre retirée) sont ignorés.
 */
export async function getCardsBySlugs(slugs: unknown): Promise<ProductCardData[]> {
  if (!Array.isArray(slugs)) return [];
  const wanted = slugs
    .filter((s): s is string => typeof s === "string" && s.length <= 120 && SLUG.test(s))
    .slice(0, 200);
  if (!wanted.length) return [];
  const bySlug = new Map((await getCatalog()).map((i) => [i.slug, i]));
  return wanted.flatMap((s) => {
    const item = bySlug.get(s);
    return item ? [toCardData(item)] : [];
  });
}
