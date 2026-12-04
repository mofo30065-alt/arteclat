/**
 * Œuvres des sections d'accueil (spec 8.5, 8.7, 8.9). Module pur.
 */
import type { CatalogItem } from "@/lib/catalog/collection";
import { newestAvailable } from "@/lib/catalog/collection";
import { sortRows } from "@/lib/catalog/filters";

export { newestAvailable };

/**
 * Œuvres d'un artiste, éventuellement limitées à un catalogue (« ses tableaux ») :
 * disponibles d'abord, gammes de prix mélangées (ordre « Pertinence », D41).
 * Les réservées et vendues ne servent qu'à compléter s'il manque des œuvres disponibles.
 */
export function artistSelection(
  catalog: CatalogItem[],
  artistSlug: string,
  limit: number,
  catalogueId?: string | null,
): CatalogItem[] {
  const own = catalog.filter((i) => i.artist === artistSlug);
  const inCatalogue = catalogueId ? own.filter((i) => i.catalogueId === catalogueId) : own;
  // Si le catalogue demandé ne contient rien de disponible, on prend toutes ses œuvres.
  const pool = inCatalogue.some((i) => i.status === "available") ? inCatalogue : own;
  // « Pertinence » range les disponibles, puis les réservées, puis les vendues.
  return sortRows(pool, "pertinence").slice(0, limit);
}
