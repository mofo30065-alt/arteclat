"use server";

import { refresh, updateTag } from "next/cache";
import { HOME_SECTION_TYPES } from "@/lib/admin/content-schemas";
import { parseContent } from "@/lib/admin/content";
import { isSlug, isUniqueViolation, reader, type ActionState } from "@/lib/admin/form";
import { adminSession, failed, FORBIDDEN } from "@/lib/admin/guard";
import { cleanHtml } from "@/lib/admin/html";
import type { Json } from "@/lib/database.types";

/**
 * Contenu du site (spec 16.6) : sections de l'accueil, menus, pages (versionnées par la base)
 * et FAQ. Le bandeau d'annonce est dans les paramètres.
 */

type Table = "home_sections" | "menus" | "faq";

/** Échange la position de la ligne avec sa voisine (même emplacement pour les menus). */
async function swap(
  supabase: NonNullable<Awaited<ReturnType<typeof adminSession>>>["supabase"],
  table: Table,
  id: string,
  dir: "up" | "down",
  scope?: { column: "location"; value: string },
) {
  let q = supabase.from(table).select("id, position").order("position").order("id");
  if (scope) q = (q as typeof q).eq(scope.column as never, scope.value as never);
  const { data } = await q;
  const rows = (data ?? []) as { id: string; position: number }[];
  const i = rows.findIndex((r) => r.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= rows.length) return;
  [rows[i], rows[j]] = [rows[j]!, rows[i]!];
  // Positions renumérotées 0..n : l'ordre reste stable même si des positions étaient égales.
  for (const [position, r] of rows.entries()) {
    await supabase.from(table).update({ position }).eq("id", r.id);
  }
}

// ---------------------------------------------------------------------------
// Accueil
// ---------------------------------------------------------------------------

export async function saveHomeSection(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const f = reader(fd);
  const content = parseContent(f.str("content"));
  if (!content)
    return { ok: false, message: "Contenu illisible : rechargez la page et réessayez." };
  const { error } = await session.supabase
    .from("home_sections")
    .update({ content: content as NonNullable<Json>, enabled: f.bool("enabled") })
    .eq("id", f.str("id"));
  if (error) return failed("section d'accueil", error);
  updateTag("home");
  refresh();
  return { ok: true, message: "Section enregistrée. L'accueil est à jour." };
}

export async function homeSectionOperation(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const f = reader(fd);
  const id = f.str("id");
  switch (f.str("op")) {
    case "up":
    case "down":
      await swap(supabase, "home_sections", id, f.str("op") as "up" | "down");
      break;
    case "toggle": {
      const { data } = await supabase.from("home_sections").select("enabled").eq("id", id).single();
      if (!data) return { ok: false, message: "Section introuvable." };
      await supabase.from("home_sections").update({ enabled: !data.enabled }).eq("id", id);
      break;
    }
    case "create": {
      const type = f.str("type");
      if (!HOME_SECTION_TYPES[type]) return { ok: false, message: "Type de section inconnu." };
      const { data: last } = await supabase
        .from("home_sections")
        .select("position")
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { error } = await supabase
        .from("home_sections")
        .insert({ type, enabled: false, position: (last?.position ?? 0) + 1, content: {} });
      if (error) return failed("nouvelle section", error);
      updateTag("home");
      refresh();
      return {
        ok: true,
        message: "Section ajoutée en fin d'accueil, désactivée : remplissez-la puis activez-la.",
      };
    }
    case "delete": {
      const { error } = await supabase.from("home_sections").delete().eq("id", id);
      if (error) return failed("suppression section", error);
      break;
    }
    default:
      return { ok: false, message: "Action inconnue." };
  }
  updateTag("home");
  refresh();
  return { ok: true, message: "Accueil mis à jour." };
}

// ---------------------------------------------------------------------------
// Menus
// ---------------------------------------------------------------------------

export async function saveMenu(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const f = reader(fd);
  const content = parseContent(f.str("content"));
  if (!content)
    return { ok: false, message: "Contenu illisible : rechargez la page et réessayez." };
  if (typeof content.label !== "string" || !content.label) {
    return { ok: false, errors: ["Le libellé du menu est obligatoire."] };
  }
  const { error } = await session.supabase
    .from("menus")
    .update({ content: content as NonNullable<Json> })
    .eq("id", f.str("id"));
  if (error) return failed("menu", error);
  updateTag("menus");
  refresh();
  return { ok: true, message: "Menu enregistré." };
}

export async function menuOperation(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const f = reader(fd);
  const id = f.str("id");
  const location = f.str("location") === "footer" ? "footer" : "header";
  switch (f.str("op")) {
    case "up":
    case "down":
      await swap(supabase, "menus", id, f.str("op") as "up" | "down", {
        column: "location",
        value: location,
      });
      break;
    case "create": {
      const { data: last } = await supabase
        .from("menus")
        .select("position")
        .eq("location", location)
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();
      const content =
        location === "header"
          ? { label: "NOUVEAU MENU", href: "/", columns: [], visuals: [] }
          : { label: "NOUVELLE COLONNE", links: [] };
      const { error } = await supabase
        .from("menus")
        .insert({ location, position: (last?.position ?? 0) + 1, content });
      if (error) return failed("nouveau menu", error);
      break;
    }
    case "delete": {
      const { data } = await supabase.from("menus").select("content").eq("id", id).single();
      const links = JSON.stringify(data?.content ?? {});
      if (links.includes("/renoncer-au-contrat")) {
        return {
          ok: false,
          message:
            "Cette colonne contient le lien « Renoncer au contrat ici », obligatoire : déplacez-le d'abord.",
        };
      }
      const { error } = await supabase.from("menus").delete().eq("id", id);
      if (error) return failed("suppression menu", error);
      break;
    }
    default:
      return { ok: false, message: "Action inconnue." };
  }
  updateTag("menus");
  refresh();
  return { ok: true, message: "Menus mis à jour." };
}

// ---------------------------------------------------------------------------
// Pages (versionnées) et FAQ
// ---------------------------------------------------------------------------

export async function savePage(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const f = reader(fd);
  const existing = f.str("existing");
  const slug = (existing || f.str("slug")).toLowerCase();
  const errors: string[] = [];
  if (!isSlug(slug)) errors.push("L'adresse ne peut contenir que a–z, 0–9 et des tirets.");
  const title = f.str("title");
  if (!title) errors.push("Le titre est obligatoire.");
  if (errors.length) return { ok: false, errors, message: "Corrigez les champs signalés." };
  const seoTitle = f.opt("seo_title");
  const seoDescription = f.opt("seo_description");
  const row = {
    title,
    body_html: cleanHtml(f.str("body_html")),
    kind: f.str("kind") === "legal" ? "legal" : "content",
    seo: seoTitle || seoDescription ? { title: seoTitle, description: seoDescription } : null,
  };
  const { error } = existing
    ? await supabase.from("pages").update(row).eq("slug", existing)
    : await supabase.from("pages").insert({ ...row, slug, updated_by: session.admin.id });
  if (error) {
    if (isUniqueViolation(error))
      return { ok: false, errors: [`La page « ${slug} » existe déjà.`] };
    return failed("page", error);
  }
  updateTag("pages");
  refresh();
  return existing
    ? { ok: true, message: "Page enregistrée. La version précédente est conservée." }
    : { ok: true, message: "Page créée.", redirectTo: `/admin/contenu/pages/${slug}` };
}

/** Republie une version antérieure (elle devient la version courante ; l'actuelle est gardée). */
export async function restorePageVersion(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const { data: v } = await supabase
    .from("page_versions")
    .select("slug, version, title, body_html, seo")
    .eq("id", Number(fd.get("version_id")))
    .single();
  if (!v) return { ok: false, message: "Version introuvable." };
  const { error } = await supabase
    .from("pages")
    .update({ title: v.title, body_html: v.body_html, seo: v.seo })
    .eq("slug", v.slug);
  if (error) return failed("restauration page", error);
  updateTag("pages");
  refresh();
  return { ok: true, message: `Version ${v.version} rétablie.` };
}

export async function deletePage(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { error } = await session.supabase
    .from("pages")
    .delete()
    .eq("slug", String(fd.get("slug")));
  if (error) return failed("suppression page", error);
  updateTag("pages");
  return { ok: true, message: "Page supprimée.", redirectTo: "/admin/contenu/pages" };
}

export async function saveFaq(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const f = reader(fd);
  const id = f.str("id");
  const question = f.str("question");
  const answer = cleanHtml(f.str("answer_html"));
  if (!question || !answer)
    return { ok: false, errors: ["La question et la réponse sont obligatoires."] };
  const row = { question, answer_html: answer, category: f.opt("category") };
  let error;
  if (id) {
    ({ error } = await supabase.from("faq").update(row).eq("id", id));
  } else {
    const { data: last } = await supabase
      .from("faq")
      .select("position")
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    ({ error } = await supabase
      .from("faq")
      .insert({ ...row, position: (last?.position ?? 0) + 1 }));
  }
  if (error) return failed("FAQ", error);
  updateTag("faq");
  refresh();
  return { ok: true, message: id ? "Question enregistrée." : "Question ajoutée." };
}

export async function faqOperation(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const f = reader(fd);
  const id = f.str("id");
  if (f.str("op") === "delete") {
    const { error } = await supabase.from("faq").delete().eq("id", id);
    if (error) return failed("suppression FAQ", error);
  } else if (f.str("op") === "up" || f.str("op") === "down") {
    await swap(supabase, "faq", id, f.str("op") as "up" | "down");
  } else {
    return { ok: false, message: "Action inconnue." };
  }
  updateTag("faq");
  refresh();
  return { ok: true, message: "FAQ mise à jour." };
}
