"use server";

import { refresh, updateTag } from "next/cache";
import { slugsFromLines } from "@/lib/admin/catalog";
import { isSlug, isUniqueViolation, reader, type ActionState } from "@/lib/admin/form";
import { adminSession, failed, FORBIDDEN } from "@/lib/admin/guard";
import { cleanHtml } from "@/lib/admin/html";
import type { Json } from "@/lib/database.types";
import { slugify } from "@/lib/import/fiche";

/**
 * Collections (spec 16.5) : textes, visuel, visibilité, règle automatique (prix, format,
 * artiste, nouveautés, toutes) ou sélection manuelle ordonnée.
 */

const KINDS = ["catalogue", "theme", "format", "prix", "artiste", "selection"] as const;
type Kind = (typeof KINDS)[number];

function invalidate() {
  updateTag("categories");
  updateTag("artworks");
  updateTag("menus");
  updateTag("home");
}

export async function saveCollection(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const f = reader(fd);
  const id = f.str("id") || null;
  const errors: string[] = [];

  const name = f.str("name");
  if (!name) errors.push("Le nom est obligatoire.");
  const slug = f.str("slug") ? f.str("slug").toLowerCase() : slugify(name);
  if (!isSlug(slug)) errors.push("L'adresse (slug) ne peut contenir que a–z, 0–9 et des tirets.");
  const kind = (KINDS as readonly string[]).includes(f.str("kind"))
    ? (f.str("kind") as Kind)
    : "selection";
  const image = f.opt("image_path");
  if (image && !image.startsWith("site/"))
    errors.push("Le visuel doit être dans le dossier « site ».");

  let rule: Json | null = null;
  switch (f.str("rule_mode")) {
    case "all":
      rule = { all: true };
      break;
    case "newest": {
      const n = f.int("rule_newest");
      if (!n || n < 1 || n > 200) errors.push("Nouveautés : indiquez un nombre entre 1 et 200.");
      rule = { newest: n ?? 24 };
      break;
    }
    case "price": {
      const min = f.str("rule_min") ? f.euros("rule_min") : null;
      const max = f.str("rule_max") ? f.euros("rule_max") : null;
      if ((f.str("rule_min") && min === null) || (f.str("rule_max") && max === null)) {
        errors.push("Prix de la règle invalide.");
      }
      if (min === null && max === null)
        errors.push("Règle de prix : indiquez un minimum ou un maximum.");
      if (min !== null && max !== null && min > max)
        errors.push("Le prix minimum dépasse le maximum.");
      rule = {
        ...(min !== null ? { min_price_cents: min } : {}),
        ...(max !== null ? { max_price_cents: max } : {}),
        ...(f.str("rule_catalogue") ? { catalogue: f.str("rule_catalogue") } : {}),
      };
      break;
    }
    case "format": {
      const format = f.str("rule_format");
      if (!["petit", "moyen", "grand", "tres-grand"].includes(format))
        errors.push("Choisissez le format.");
      rule = { format };
      break;
    }
    case "artist": {
      const artist = f.str("rule_artist");
      if (!artist) errors.push("Choisissez l'artiste.");
      rule = { artist_id: artist };
      break;
    }
    default:
      rule = null; // sélection manuelle
  }
  if (errors.length) return { ok: false, errors, message: "Corrigez les champs signalés." };

  const row = {
    name,
    slug,
    kind,
    eyebrow: f.opt("eyebrow"),
    heading: f.opt("heading"),
    subheading: f.opt("subheading"),
    intro_html: cleanHtml(f.str("intro_html")),
    image_path: image,
    rule,
    parent_id: f.opt("parent_id"),
    sort_order: f.int("sort_order") ?? 0,
    visible: f.bool("visible"),
  };
  const { data, error } = id
    ? await supabase.from("categories").update(row).eq("id", id).select("id").single()
    : await supabase.from("categories").insert(row).select("id").single();
  if (error) {
    if (isUniqueViolation(error))
      return { ok: false, errors: [`L'adresse « ${slug} » est déjà prise.`] };
    return failed("collection", error);
  }

  // Sélection manuelle ordonnée : une œuvre par ligne (slug ou adresse de la fiche).
  if (fd.has("manual")) {
    const slugs = slugsFromLines(f.lines("manual"));
    const { data: found } = slugs.length
      ? await supabase.from("artworks").select("id, slug").in("slug", slugs)
      : { data: [] as { id: string; slug: string }[] };
    const idOf = new Map((found ?? []).map((a) => [a.slug, a.id]));
    const missing = slugs.filter((s) => !idOf.has(s));
    await supabase.from("artwork_categories").delete().eq("category_id", data.id);
    const rows = slugs
      .filter((s) => idOf.has(s))
      .map((s, position) => ({ category_id: data.id, artwork_id: idOf.get(s)!, position }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error: linkError } = await supabase
        .from("artwork_categories")
        .insert(rows.slice(i, i + 500));
      if (linkError) return failed("sélection manuelle", linkError);
    }
    if (missing.length) {
      invalidate();
      refresh();
      return {
        ok: true,
        message: `Collection enregistrée. ${missing.length} œuvre(s) introuvable(s) ignorée(s) : ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? "…" : ""}`,
      };
    }
  }

  invalidate();
  refresh();
  return id
    ? { ok: true, message: "Collection enregistrée." }
    : { ok: true, message: "Collection créée.", redirectTo: `/admin/collections/${data.id}` };
}

export async function deleteCollection(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const id = String(fd.get("id") ?? "");
  const { count } = await supabase
    .from("artworks")
    .select("id", { count: "exact", head: true })
    .eq("catalogue_id", id);
  if ((count ?? 0) > 0) {
    return {
      ok: false,
      message: "Ce catalogue contient des œuvres : il ne peut pas être supprimé.",
    };
  }
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return failed("suppression collection", error);
  invalidate();
  return { ok: true, message: "Collection supprimée.", redirectTo: "/admin/collections" };
}
