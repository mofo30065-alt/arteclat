"use server";

import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import {
  copySlug,
  formatFromDimensions,
  orientationFromDimensions,
  type Format,
} from "@/lib/admin/catalog";
import {
  isSlug,
  isUniqueViolation,
  parseDecimal,
  parseEuros,
  reader,
  uniqueLines,
  type ActionState,
} from "@/lib/admin/form";
import { adminSession, failed, FORBIDDEN } from "@/lib/admin/guard";
import { cleanHtml } from "@/lib/admin/html";
import type { Database } from "@/lib/database.types";
import { processOutbox } from "@/lib/email/outbox";
import { slugify } from "@/lib/import/fiche";

/**
 * Œuvres (spec 16.2) : création, modification, photos, duplication, masquage, vente hors site,
 * libération d'une réservation. Écritures avec la session admin (RLS) ; ventes et libérations
 * par des fonctions SQL qui revérifient le rôle.
 */

type ArtworkInsert = Database["public"]["Tables"]["artworks"]["Insert"];
type Accordion = { title: string; html: string };

const FORMATS: Format[] = ["petit", "moyen", "grand", "tres-grand"];

function invalidate(...slugs: (string | null | undefined)[]) {
  updateTag("artworks");
  updateTag("categories");
  updateTag("home");
  for (const s of new Set(slugs)) if (s) updateTag(`artwork:${s}`);
}

export async function saveArtwork(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const f = reader(fd);
  const id = f.str("id") || null;
  const errors: string[] = [];

  const title = f.str("title");
  if (!title) errors.push("Le titre est obligatoire.");
  const slug = f.str("slug") ? f.str("slug").toLowerCase() : slugify(title);
  if (!isSlug(slug)) errors.push("L'adresse (slug) ne peut contenir que a–z, 0–9 et des tirets.");
  const artistId = f.str("artist_id");
  if (!artistId) errors.push("Choisissez l'artiste.");
  const catalogueId = f.str("catalogue_id");
  if (!catalogueId) errors.push("Choisissez le catalogue.");
  const price = f.euros("price");
  if (price === null) errors.push("Indiquez le prix en euros (ex. 1350 ou 1350,50).");
  const compareAt = f.str("compare_at") ? f.euros("compare_at") : null;
  if (f.str("compare_at") && compareAt === null) errors.push("Prix barré invalide.");
  if (compareAt !== null && price !== null && compareAt <= price) {
    errors.push("Le prix barré doit être supérieur au prix.");
  }

  const kind = f.str("kind") === "edition" ? "edition" : "unique";
  const editionSize = f.int("edition_size");
  if (f.str("edition_size") && (editionSize === null || editionSize < 1)) {
    errors.push("Le tirage doit être un nombre entier positif.");
  }
  const stockInput = f.int("stock");
  if (kind === "edition" && (stockInput === null || stockInput < 0)) {
    errors.push("Indiquez le nombre d'exemplaires disponibles (0 ou plus).");
  }

  const dims = { width: f.num("width_cm"), height: f.num("height_cm"), depth: f.num("depth_cm") };
  for (const [k, label] of [
    ["width_cm", "largeur"],
    ["height_cm", "hauteur"],
    ["depth_cm", "profondeur"],
  ] as const) {
    if (f.str(k) && f.num(k) === null) errors.push(`Dimension invalide (${label}).`);
  }
  const formatChoice = f.str("format");
  const format = FORMATS.includes(formatChoice as Format)
    ? (formatChoice as Format)
    : formatFromDimensions(dims.width, dims.height);

  // Accordéons personnalisés : titre + texte, lignes vides ignorées.
  const accordions: Accordion[] = [];
  const titles = f.all("accordion_title");
  const bodies = f.all("accordion_html");
  titles.forEach((t, i) => {
    const html = cleanHtml(bodies[i]);
    if (t.trim() && html) accordions.push({ title: t.trim(), html });
  });

  const publishedRaw = f.str("published_at");
  const publishedAt = publishedRaw ? new Date(`${publishedRaw}T00:00:00+01:00`) : null;
  if (publishedRaw && Number.isNaN(publishedAt!.getTime()))
    errors.push("Date de publication invalide.");

  if (errors.length) return { ok: false, errors, message: "Corrigez les champs signalés." };

  // Statut : brouillon / en vente / masquée depuis le formulaire. Réservée et vendue ne changent
  // que par une commande ou les actions dédiées.
  let current: { status: string; slug: string; published_at: string | null } | null = null;
  if (id) {
    const { data } = await supabase
      .from("artworks")
      .select("status, slug, published_at")
      .eq("id", id)
      .single();
    current = data;
    if (!current) return { ok: false, message: "Œuvre introuvable." };
  }
  const wanted = f.str("status");
  let status = (["draft", "available", "hidden"].includes(wanted) ? wanted : "draft") as
    "draft" | "available" | "hidden" | "reserved" | "sold";
  if (current && (current.status === "reserved" || current.status === "sold")) {
    status = current.status;
  }
  let stock = kind === "edition" ? stockInput! : status === "sold" ? 0 : 1;
  if (kind === "unique" && current?.status === "sold") stock = 0;
  // Édition épuisée ou réapprovisionnée : statut suivi du stock.
  if (kind === "edition" && (status === "available" || status === "sold")) {
    status = stock > 0 ? "available" : "sold";
  }

  const row: ArtworkInsert = {
    title,
    slug,
    artist_id: artistId,
    catalogue_id: catalogueId,
    kind,
    edition_size: kind === "edition" ? editionSize : null,
    edition_number: f.opt("edition_number"),
    stock,
    type_label: f.opt("type_label"),
    technique: f.opt("technique"),
    support: f.opt("support"),
    signature: f.opt("signature"),
    colors: f.lines("colors", /[,\n]/),
    style: f.opt("style"),
    subject: f.opt("subject"),
    width_cm: dims.width,
    height_cm: dims.height,
    depth_cm: dims.depth,
    format,
    orientation: orientationFromDimensions(dims.width, dims.height),
    price_cents: price!,
    compare_at_cents: compareAt,
    reference: f.opt("reference"),
    certificate_number: f.opt("certificate_number"),
    summary_html: cleanHtml(f.str("summary_html")),
    description_html: cleanHtml(f.str("description_html")),
    accordions: accordions.length ? accordions : null,
    tags: f
      .lines("tags", /[,\n]/)
      .map((t) => slugify(t))
      .filter(Boolean),
    status,
    // Mise en vente sans date : publiée maintenant (une œuvre sans date reste invisible).
    published_at: publishedAt
      ? publishedAt.toISOString()
      : status === "draft"
        ? null
        : (current?.published_at ?? new Date().toISOString()),
    seo_title: f.opt("seo_title"),
    seo_description: f.opt("seo_description"),
  };

  const query = id
    ? supabase.from("artworks").update(row).eq("id", id).select("id").single()
    : supabase.from("artworks").insert(row).select("id").single();
  const { data: saved, error } = await query;
  if (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, errors: [`L'adresse « ${slug} » est déjà prise par une autre œuvre.`] };
    }
    return failed("œuvre", error);
  }
  const artworkId = saved.id;

  // Collections reliées à la main (hors catalogue principal et collections à règle).
  const collections = f.all("collections");
  const manual = new Set(uniqueLines(f.str("manual_ids"), /,/));
  const { data: links } = await supabase
    .from("artwork_categories")
    .select("category_id")
    .eq("artwork_id", artworkId);
  const linked = new Set((links ?? []).map((l) => l.category_id));
  const toRemove = [...linked].filter((c) => manual.has(c) && !collections.includes(c));
  const toAdd = collections.filter((c) => !linked.has(c));
  if (toRemove.length) {
    await supabase
      .from("artwork_categories")
      .delete()
      .eq("artwork_id", artworkId)
      .in("category_id", toRemove);
  }
  for (const categoryId of toAdd) {
    const { data: last } = await supabase
      .from("artwork_categories")
      .select("position")
      .eq("category_id", categoryId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    await supabase
      .from("artwork_categories")
      .insert({
        artwork_id: artworkId,
        category_id: categoryId,
        position: (last?.position ?? 0) + 1,
      });
  }

  // Formats de tirage (D14).
  const variantError = await saveVariants(supabase, artworkId, fd);
  if (variantError) return { ok: false, errors: [variantError] };

  invalidate(slug, current?.slug);
  refresh();
  return id
    ? { ok: true, message: "Œuvre enregistrée." }
    : { ok: true, message: "Œuvre créée.", redirectTo: `/admin/oeuvres/${artworkId}` };
}

async function saveVariants(
  supabase: NonNullable<Awaited<ReturnType<typeof adminSession>>>["supabase"],
  artworkId: string,
  fd: FormData,
): Promise<string | null> {
  const f = reader(fd);
  if (!fd.has("variant_label")) return null;
  const ids = f.all("variant_id");
  const labels = f.all("variant_label");
  const prices = f.all("variant_price");
  const widths = f.all("variant_width");
  const heights = f.all("variant_height");
  const finishes = f.all("variant_finish");
  const enabled = f.all("variant_enabled");
  const rows: Database["public"]["Tables"]["artwork_variants"]["Insert"][] = [];
  for (let i = 0; i < labels.length; i++) {
    const label = labels[i]!.trim();
    if (!label) continue;
    const price = parseEuros(prices[i] ?? "");
    if (price === null) return `Prix invalide pour le format « ${label} ».`;
    const num = (v: string | undefined) => {
      const n = parseDecimal(v ?? "");
      return n && n > 0 ? n : null;
    };
    rows.push({
      ...(ids[i] ? { id: ids[i] } : {}),
      artwork_id: artworkId,
      label,
      price_cents: price,
      width_cm: num(widths[i]),
      height_cm: num(heights[i]),
      finish: finishes[i]?.trim() || null,
      position: rows.length,
      enabled: enabled[i] !== "false",
    });
  }
  const { data: existing } = await supabase
    .from("artwork_variants")
    .select("id")
    .eq("artwork_id", artworkId);
  const kept = new Set(rows.map((r) => r.id).filter(Boolean));
  const removed = (existing ?? []).map((v) => v.id).filter((v) => !kept.has(v));
  if (removed.length) await supabase.from("artwork_variants").delete().in("id", removed);
  for (const r of rows) {
    const { error } = r.id
      ? await supabase.from("artwork_variants").update(r).eq("id", r.id)
      : await supabase.from("artwork_variants").insert(r);
    if (error) {
      return isUniqueViolation(error)
        ? `Deux formats portent le même libellé « ${r.label} ».`
        : "Enregistrement des formats impossible.";
    }
  }
  // Prix affiché « à partir de » : celui du plus petit format actif.
  const active = rows.filter((r) => r.enabled !== false);
  if (active.length) {
    await supabase
      .from("artworks")
      .update({ price_cents: Math.min(...active.map((r) => r.price_cents)) })
      .eq("id", artworkId);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

export type PhotoInput = {
  id?: string;
  path: string;
  width: number | null;
  height: number | null;
  alt: string;
  is_in_situ: boolean;
};

/** Enregistre la liste ordonnée des photos (ajouts, ordre, textes alternatifs, suppressions). */
export async function saveArtworkPhotos(
  artworkId: string,
  photos: PhotoInput[],
): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  if (photos.some((p) => !p.path || p.path.startsWith("/") || p.path.includes(".."))) {
    return { ok: false, message: "Chemin de photo invalide." };
  }
  const { data: art } = await supabase.from("artworks").select("slug").eq("id", artworkId).single();
  if (!art) return { ok: false, message: "Œuvre introuvable." };

  const { data: existing } = await supabase
    .from("artwork_images")
    .select("id, path")
    .eq("artwork_id", artworkId);
  // Une photo déjà enregistrée est retrouvée par son chemin (enregistrements successifs).
  const byPath = new Map((existing ?? []).map((i) => [i.path, i.id]));
  photos = photos.map((p) => ({ ...p, id: p.id ?? byPath.get(p.path) }));
  const keep = new Set(photos.map((p) => p.id).filter(Boolean));
  const removed = (existing ?? []).map((i) => i.id).filter((i) => !keep.has(i));
  if (removed.length) await supabase.from("artwork_images").delete().in("id", removed);

  for (const [position, p] of photos.entries()) {
    const values = {
      artwork_id: artworkId,
      path: p.path,
      width: p.width,
      height: p.height,
      alt: p.alt.trim() || null,
      is_in_situ: p.is_in_situ,
      position,
    };
    const { error } = p.id
      ? await supabase.from("artwork_images").update(values).eq("id", p.id)
      : await supabase.from("artwork_images").insert(values);
    if (error) {
      return isUniqueViolation(error)
        ? { ok: false, message: "Cette photo est déjà dans la galerie." }
        : failed("photos", error);
    }
  }
  invalidate(art.slug);
  refresh();
  return { ok: true, message: "Photos enregistrées." };
}

// ---------------------------------------------------------------------------
// Actions (dupliquer, masquer, remettre en vente, vendue hors site, libérer, supprimer)
// ---------------------------------------------------------------------------

const OP_ERRORS: Record<string, string> = {
  invalid_status: "Action impossible au statut actuel de l'œuvre.",
  out_of_stock: "Plus aucun exemplaire en stock.",
  artwork_not_found: "Œuvre introuvable.",
  forbidden: "Action réservée à l'administrateur.",
};

export async function artworkOperation(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { supabase } = session;
  const id = String(fd.get("id") ?? "");
  const op = String(fd.get("op") ?? "");
  const { data: art } = await supabase.from("artworks").select("*").eq("id", id).single();
  if (!art) return { ok: false, message: OP_ERRORS.artwork_not_found };

  const rpcError = (e: { message: string } | null) => {
    if (!e) return null;
    const code = Object.keys(OP_ERRORS).find((k) => e.message.includes(k));
    return { ok: false, message: code ? OP_ERRORS[code] : "L'action a échoué." } as ActionState;
  };

  switch (op) {
    case "hide":
    case "publish": {
      if (!["available", "hidden", "draft"].includes(art.status)) {
        return { ok: false, message: OP_ERRORS.invalid_status };
      }
      const status =
        op === "hide" ? "hidden" : art.kind === "edition" && art.stock < 1 ? "sold" : "available";
      const { error } = await supabase
        .from("artworks")
        .update({ status, published_at: art.published_at ?? new Date().toISOString() })
        .eq("id", id);
      if (error) return failed("statut œuvre", error);
      invalidate(art.slug);
      refresh();
      return {
        ok: true,
        message: op === "hide" ? "Œuvre masquée du site." : "Œuvre en vente sur le site.",
      };
    }
    case "mark_sold": {
      const { error } = await supabase.rpc("admin_mark_artwork_sold", { p_artwork_id: id });
      const err = rpcError(error);
      if (err) return err;
      invalidate(art.slug);
      refresh();
      return {
        ok: true,
        message:
          art.kind === "edition"
            ? "Un exemplaire vendu hors site : stock diminué d'une unité."
            : "Œuvre marquée vendue (vente hors site).",
      };
    }
    case "release": {
      const { error } = await supabase.rpc("admin_release_artwork", { p_artwork_id: id });
      const err = rpcError(error);
      if (err) return err;
      invalidate(art.slug);
      after(async () => {
        try {
          await processOutbox({ limit: 20 });
        } catch (e) {
          console.error("E-mails différés :", e);
        }
      });
      refresh();
      return {
        ok: true,
        message: art.reserved_order_id
          ? "Réservation libérée : la commande est annulée et le client prévenu."
          : "Réservation libérée.",
      };
    }
    case "duplicate": {
      const { data: similar } = await supabase
        .from("artworks")
        .select("slug")
        .like("slug", `${art.slug.replace(/-copie(-\d+)?$/, "")}-copie%`);
      const slug = copySlug(art.slug, new Set((similar ?? []).map((s) => s.slug)));
      const copy: ArtworkInsert = {
        ...art,
        id: undefined,
        slug,
        title: `${art.title} (copie)`,
        status: "draft",
        stock: art.kind === "edition" ? art.stock : 1,
        reserved_until: null,
        reserved_order_id: null,
        published_at: null,
        source_url: null,
        search: undefined,
        created_at: undefined,
        updated_at: undefined,
      };
      const { data: created, error } = await supabase
        .from("artworks")
        .insert(copy)
        .select("id")
        .single();
      if (error) return failed("duplication", error);
      const [{ data: cats }, { data: variants }] = await Promise.all([
        supabase.from("artwork_categories").select("category_id, position").eq("artwork_id", id),
        supabase
          .from("artwork_variants")
          .select("label, width_cm, height_cm, finish, price_cents, sku, position, enabled")
          .eq("artwork_id", id),
      ]);
      if (cats?.length) {
        await supabase
          .from("artwork_categories")
          .insert(cats.map((c) => ({ ...c, artwork_id: created.id })));
      }
      if (variants?.length) {
        await supabase
          .from("artwork_variants")
          .insert(variants.map((v) => ({ ...v, artwork_id: created.id })));
      }
      refresh();
      return {
        ok: true,
        message: "Copie créée en brouillon (sans les photos).",
        redirectTo: `/admin/oeuvres/${created.id}`,
      };
    }
    case "delete": {
      const { count } = await supabase
        .from("order_items")
        .select("id", { count: "exact", head: true })
        .eq("artwork_id", id);
      if ((count ?? 0) > 0) {
        return {
          ok: false,
          message: "Cette œuvre figure dans une commande : masquez-la plutôt que de la supprimer.",
        };
      }
      const { error } = await supabase.from("artworks").delete().eq("id", id);
      if (error) return failed("suppression œuvre", error);
      invalidate(art.slug);
      return { ok: true, message: "Œuvre supprimée.", redirectTo: "/admin/oeuvres" };
    }
    default:
      return { ok: false, message: "Action inconnue." };
  }
}
