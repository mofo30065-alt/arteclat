"use server";

import { refresh, updateTag } from "next/cache";
import { isSlug, isUniqueViolation, reader, type ActionState } from "@/lib/admin/form";
import { adminSession, failed, FORBIDDEN } from "@/lib/admin/guard";
import { cleanHtml } from "@/lib/admin/html";
import { slugify } from "@/lib/import/fiche";

/** Artistes (spec 16.4) : fiche, photo, biographie, disciplines, liens, mise en avant, ordre. */

const URL_RE = /^https:\/\/[^\s]+$/i;

function invalidate() {
  updateTag("artworks");
  updateTag("categories");
  updateTag("home");
  updateTag("menus");
}

export async function saveArtist(_prev: ActionState, fd: FormData): Promise<ActionState> {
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
  const photo = f.opt("photo_path");
  if (photo && !photo.startsWith("site/"))
    errors.push("La photo doit être dans le dossier « site ».");
  const links: Record<string, string> = {};
  for (const k of ["website", "instagram"] as const) {
    const v = f.str(k);
    if (v && !URL_RE.test(v))
      errors.push(
        `Le lien ${k === "website" ? "du site" : "Instagram"} doit commencer par https://.`,
      );
    if (v) links[k] = v;
  }
  if (errors.length) return { ok: false, errors, message: "Corrigez les champs signalés." };

  const row = {
    name,
    slug,
    photo_path: photo,
    bio_html: cleanHtml(f.str("bio_html")),
    disciplines: f.lines("disciplines", /[,\n]/),
    links: Object.keys(links).length ? links : null,
    featured: f.bool("featured"),
    sort_order: f.int("sort_order") ?? 0,
  };
  const { data, error } = id
    ? await supabase.from("artists").update(row).eq("id", id).select("id").single()
    : await supabase.from("artists").insert(row).select("id").single();
  if (error) {
    if (isUniqueViolation(error))
      return { ok: false, errors: [`L'adresse « ${slug} » est déjà prise.`] };
    return failed("artiste", error);
  }

  // Nouvel artiste : sa collection (page des œuvres de l'artiste), comme pour les artistes importés.
  if (!id && f.bool("create_collection")) {
    const { error: catError } = await supabase.from("categories").insert({
      kind: "artiste",
      name: name.toUpperCase(),
      slug,
      rule: { artist_id: data.id },
      visible: true,
    });
    if (catError && !isUniqueViolation(catError))
      console.error("Collection d'artiste :", catError.message);
  }

  invalidate();
  refresh();
  return id
    ? { ok: true, message: "Artiste enregistré." }
    : { ok: true, message: "Artiste créé.", redirectTo: `/admin/artistes/${data.id}` };
}

export async function deleteArtist(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const id = String(fd.get("id") ?? "");
  const { count } = await supabase
    .from("artworks")
    .select("id", { count: "exact", head: true })
    .eq("artist_id", id);
  if ((count ?? 0) > 0) {
    return {
      ok: false,
      message: `Impossible : ${count} œuvre(s) de cet artiste sont au catalogue.`,
    };
  }
  await supabase
    .from("categories")
    .delete()
    .eq("kind", "artiste")
    .contains("rule", { artist_id: id });
  const { error } = await supabase.from("artists").delete().eq("id", id);
  if (error) return failed("suppression artiste", error);
  invalidate();
  return { ok: true, message: "Artiste supprimé.", redirectTo: "/admin/artistes" };
}
