import "server-only";

import { createClient } from "@/lib/supabase/server";

/** Listes de référence des formulaires admin (lues avec la session admin, sans cache). */
export async function adminReferences() {
  const supabase = await createClient();
  const [{ data: artists }, { data: categories }] = await Promise.all([
    supabase.from("artists").select("id, name, slug").order("name"),
    supabase
      .from("categories")
      .select("id, name, slug, kind, rule, visible")
      .order("kind")
      .order("sort_order"),
  ]);
  const cats = categories ?? [];
  const hasRule = (r: unknown) =>
    !!r && typeof r === "object" && Object.keys(r as object).length > 0;
  return {
    artists: artists ?? [],
    catalogues: cats.filter((c) => c.kind === "catalogue"),
    /** Collections où l'on relie une œuvre à la main (sans règle automatique). */
    manualCollections: cats.filter((c) => c.kind !== "catalogue" && !hasRule(c.rule)),
    categories: cats,
  };
}

export const CATEGORY_KIND_LABELS: Record<string, string> = {
  catalogue: "Catalogue",
  theme: "Thème",
  format: "Format",
  prix: "Prix",
  artiste: "Artiste",
  selection: "Sélection",
};
