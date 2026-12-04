import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { ArtworkDetail, DiscoverLink } from "./artwork-content";
import { getCategories } from "./data";
import type { Kind, Orientation, Size } from "./filters";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Fiche complète d'une œuvre publiée (spec 10), ou null si elle n'existe pas, n'est pas encore
 * publiée ou a été retirée. Mise en cache, invalidée avec le catalogue (`revalidateTag("artworks")`)
 * ou pour cette seule œuvre (`revalidateTag("artwork:<slug>")`).
 */
export async function getArtwork(slug: string): Promise<ArtworkDetail | null> {
  "use cache";
  cacheTag("artworks", `artwork:${slug}`);
  cacheLife("minutes");

  if (!SLUG.test(slug) || slug.length > 160) return null;

  const [categories, { data: a, error }] = await Promise.all([
    getCategories(),
    createPublicClient()
      .from("artworks")
      .select(
        `id, slug, title, artist_id, catalogue_id, kind, edition_size, edition_number, stock,
         type_label, technique, support, signature, colors, style, subject,
         width_cm, height_cm, depth_cm, format, orientation, price_cents, compare_at_cents,
         reference, certificate_number, description_html, accordions, status, reserved_until,
         published_at, seo_title, seo_description,
         artists ( id, name, slug, bio_html ),
         artwork_images ( path, width, height, alt, position, is_in_situ ),
         artwork_categories ( category_id ),
         artwork_variants ( id, label, width_cm, height_cm, finish, price_cents, position, enabled )`,
      )
      .eq("slug", slug)
      .in("status", ["available", "reserved", "sold"])
      .maybeSingle(),
  ]);
  if (error) throw new Error(`Lecture de l'œuvre impossible : ${error.message}`);
  if (!a || !a.artists) return null;
  const publishedAt = a.published_at ? Date.parse(a.published_at) : NaN;
  if (!(publishedAt <= Date.now())) return null;

  const byId = new Map(categories.map((c) => [c.id, c]));
  const catalogue = byId.get(a.catalogue_id);
  const artistCollection = categories.find(
    (c) => c.kind === "artiste" && c.rule.artist_id === a.artist_id,
  );
  const formatCollection = a.format
    ? categories.find((c) => c.kind === "format" && c.rule.format === a.format)
    : undefined;
  const themes = a.artwork_categories
    .map((l) => byId.get(l.category_id))
    .filter((c) => c?.kind === "theme");

  const discover: DiscoverLink[] = [];
  for (const c of [...themes, formatCollection, artistCollection]) {
    if (c && !discover.some((d) => d.href === `/collections/${c.slug}`)) {
      discover.push({ label: c.name.toLowerCase(), href: `/collections/${c.slug}` });
    }
  }

  const accordions = Array.isArray(a.accordions)
    ? (a.accordions as unknown[]).flatMap((x) => {
        const item = x as { title?: unknown; html?: unknown };
        return typeof item.title === "string" && typeof item.html === "string"
          ? [{ title: item.title, html: item.html }]
          : [];
      })
    : [];

  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    kind: a.kind as Kind,
    editionSize: a.edition_size,
    editionNumber: a.edition_number,
    stock: a.stock,
    typeLabel: a.type_label,
    technique: a.technique,
    support: a.support,
    signature: a.signature,
    colors: a.colors,
    style: a.style,
    subject: a.subject,
    widthCm: a.width_cm,
    heightCm: a.height_cm,
    depthCm: a.depth_cm,
    format: a.format as Size | null,
    orientation: a.orientation as Orientation | null,
    priceCents: a.price_cents,
    compareAtCents: a.compare_at_cents,
    reference: a.reference,
    certificateNumber: a.certificate_number,
    descriptionHtml: a.description_html,
    accordions,
    status: a.status as ArtworkDetail["status"],
    reservedUntil: a.reserved_until,
    seoTitle: a.seo_title,
    seoDescription: a.seo_description,
    artist: {
      id: a.artists.id,
      name: a.artists.name,
      slug: a.artists.slug,
      bioHtml: a.artists.bio_html,
      href: artistCollection ? `/collections/${artistCollection.slug}` : null,
    },
    catalogue: catalogue ? { name: catalogue.name, slug: catalogue.slug } : null,
    images: [...a.artwork_images]
      .sort((x, y) => x.position - y.position)
      .flatMap((i) =>
        i.width && i.height
          ? [
              {
                path: i.path,
                width: i.width,
                height: i.height,
                alt: i.alt || a.title,
                inSitu: i.is_in_situ,
              },
            ]
          : [],
      ),
    variants: a.artwork_variants
      .filter((v) => v.enabled)
      .sort((x, y) => x.position - y.position || x.price_cents - y.price_cents)
      .map((v) => ({
        id: v.id,
        label: v.label,
        priceCents: v.price_cents,
        widthCm: v.width_cm,
        heightCm: v.height_cm,
        finish: v.finish,
      })),
    discover,
  };
}
