/**
 * Import des images du site et contenus initiaux (spec 18.2) : npm run import:images-site [-- options]
 *   --dry-run          analyse seulement
 *   --reset-content    régénère l'accueil (home_sections) et les menus même s'ils existent déjà
 *
 * À lancer après npm run import:catalogues (les collections d'artistes et l'accueil dépendent
 * des œuvres importées). Idempotent : une image déjà envoyée (même chemin, même taille) n'est pas
 * renvoyée ; l'accueil et les menus ne sont créés que s'ils sont vides (sauf --reset-content).
 *
 * Chemins d'images en base : préfixés par le bucket (« site/categories/x.jpg »,
 * « artworks/slug/photo-2.jpg ») pour qu'une collection puisse utiliser une photo d'œuvre (D21).
 */
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs/promises";
import path from "node:path";
import type { Database, Json } from "@/lib/database.types";
import { CATALOGUE_DIRS, PRICE_COLLECTIONS } from "@/lib/import/collections";
import { slugify } from "@/lib/import/fiche";
import { giftCardVisual } from "./lib/brand-visuals";
import { processImage, retryingFetch, runPool, withRetry } from "./lib/images";

/** Visuel de la carte cadeau, généré à partir du logo (le visuel du partenaire porte sa marque). */
const GIFT_CARD_VISUAL = "art-eclat/carte-cadeau.jpg";

const ROOT = path.resolve("ressources/images-site");
const REPORT = path.resolve("docs/import-report-site.md");
const BUCKET = "site";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const resetContent = args.includes("--reset-content");

type ManifestItem = {
  fichier: string;
  section: string;
  alt: string;
  lien: string;
  titre: string;
  nb_oeuvres: number | string;
  version: string;
};

/**
 * Fichiers non envoyés (D22) : marque du partenaire (logo, carte cadeau à son nom, visuel
 * « 90 jours pour changer »), photos de ses galeries physiques sans usage sur Art Éclat.
 */
const EXCLUDED: { test: RegExp; reason: string }[] = [
  { test: /^00-logo-favicon\//, reason: "logo, favicon et visuels de la marque partenaire" },
  {
    test: /^accueil\/14-nos-galeries\//,
    reason: "galeries physiques du partenaire (section remplacée par « Comment acheter »)",
  },
  {
    test: /^accueil\/01-header-mega-menu\/13-carte-cadeau/,
    reason: "carte cadeau au nom et à l'adresse du partenaire",
  },
  {
    test: /^accueil\/01-header-mega-menu\/(02|09)-/,
    reason: "coffret et cartels au nom du partenaire (remplacé par une œuvre du catalogue)",
  },
  {
    test: /^accueil\/01-header-mega-menu\/08-/,
    reason: "image en basse résolution (remplacée par une œuvre du catalogue)",
  },
  {
    test: /^accueil\/03-slideshow-hero\/02-/,
    reason: "intérieur de la galerie physique du partenaire",
  },
  {
    test: /^accueil\/(12-arguments-scroll|13-qui-sommes-nous)\//,
    reason: "galerie physique du partenaire (remplacée par des œuvres en situation, D24)",
  },
];

const report = {
  uploaded: 0,
  skipped: 0,
  bytesIn: 0,
  bytesOut: 0,
  excluded: [] as { file: string; reason: string }[],
  errors: [] as { file: string; message: string }[],
  categoriesCreated: [] as string[],
  categoriesHidden: [] as string[],
  categoryImages: 0,
  artistPhotos: 0,
  catalogueImages: [] as { slug: string; source: string }[],
  disabledEntries: [] as string[],
  toReplace: [] as string[],
  content: "",
};

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error(
      "Il manque NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY dans .env.local.",
    );
    process.exit(1);
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: retryingFetch },
  });
}
type Db = ReturnType<typeof db>;

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what} : ${res.error.message}`);
  return res.data as T;
}

/** « l-oiseau-noir » et « loiseau-noir » désignent le même artiste. */
const looseKey = (s: string) => slugify(s).replace(/-/g, "");
const collectionSlug = (lien: string) => lien.match(/^\/collections\/([^/?#]+)/)?.[1] ?? null;

function humanize(slug: string): string {
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// ---------------------------------------------------------------------------
// 1. Envoi des fichiers
// ---------------------------------------------------------------------------

async function listFiles(dir: string, base = ""): Promise<string[]> {
  const out: string[] = [];
  for (const d of await fs.readdir(path.join(dir, base), { withFileTypes: true })) {
    const rel = base ? `${base}/${d.name}` : d.name;
    if (d.isDirectory()) out.push(...(await listFiles(dir, rel)));
    else if (/\.(jpe?g|png|webp|svg)$/i.test(d.name)) out.push(rel);
  }
  return out.sort();
}

/** Envoie les fichiers ; renvoie chemin d'origine → chemin dans le bucket (l'extension peut changer). */
async function uploadFiles(supabase: Db | null): Promise<Map<string, string>> {
  const files = await listFiles(ROOT);
  const stored = new Map<string, string>();
  const todo: string[] = [];
  for (const f of files) {
    const ex = EXCLUDED.find((x) => x.test.test(f));
    if (ex) report.excluded.push({ file: f, reason: ex.reason });
    else todo.push(f);
  }

  const listed = new Map<string, Map<string, number>>();
  async function sizes(folder: string) {
    let m = listed.get(folder);
    if (!m && supabase) {
      const { data } = await supabase.storage.from(BUCKET).list(folder, { limit: 1000 });
      m = new Map(
        (data ?? []).map((o) => [
          o.name,
          Number((o.metadata as { size?: number } | null)?.size ?? -1),
        ]),
      );
      listed.set(folder, m);
    }
    return m ?? new Map<string, number>();
  }

  let done = 0;
  await runPool(todo, 4, async (file) => {
    try {
      const src = await fs.readFile(path.join(ROOT, file));
      let buffer: Buffer;
      let contentType: string;
      let target: string;
      if (file.toLowerCase().endsWith(".svg")) {
        const text = src.toString("utf8");
        // Une icône SVG ne doit contenir ni script ni gestionnaire d'événement.
        if (/<script|\son\w+\s*=|javascript:/i.test(text))
          throw new Error("SVG refusé : contenu actif");
        buffer = src;
        contentType = "image/svg+xml";
        target = file;
      } else {
        const img = await processImage(src);
        buffer = img.buffer;
        contentType = img.contentType;
        target = file.replace(/\.[^.]+$/, `.${img.ext}`);
      }
      report.bytesIn += src.length;
      report.bytesOut += buffer.length;
      stored.set(file, `${BUCKET}/${target}`);
      if (!supabase) return;
      const folder = path.posix.dirname(target);
      const name = path.posix.basename(target);
      if ((await sizes(folder)).get(name) === buffer.length) {
        report.skipped++;
        return;
      }
      await withRetry(async () => {
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(target, buffer, { contentType, cacheControl: "31536000", upsert: true });
        if (error) throw new Error(error.message);
      });
      report.uploaded++;
    } catch (err) {
      report.errors.push({ file, message: err instanceof Error ? err.message : String(err) });
    } finally {
      done++;
      if (done % 20 === 0 || done === todo.length)
        process.stdout.write(`\rImages : ${done}/${todo.length}`);
    }
  });
  process.stdout.write("\n");
  return stored;
}

// ---------------------------------------------------------------------------
// 2. Collections, images de collection, visuels d'artistes
// ---------------------------------------------------------------------------

type Category = {
  id: string;
  slug: string;
  kind: string;
  image_path: string | null;
  source_handle: string | null;
  visible: boolean;
};
type Artist = { id: string; name: string; slug: string; photo_path: string | null };

async function syncCategories(
  supabase: Db,
  manifest: ManifestItem[],
  stored: Map<string, string>,
  usedSlugs: Set<string>,
) {
  const artists = must(
    await supabase.from("artists").select("id, name, slug, photo_path"),
    "artistes",
  ) as Artist[];
  const artistByKey = new Map(artists.map((a) => [looseKey(a.slug), a]));
  const artworks = must(
    await supabase
      .from("artworks")
      .select("id, artist_id, price_cents, status, catalogue_id")
      .in("status", ["available", "reserved", "sold"]),
    "œuvres",
  );
  const countByArtist = new Map<string, number>();
  for (const a of artworks)
    countByArtist.set(a.artist_id, (countByArtist.get(a.artist_id) ?? 0) + 1);

  let categories = must(
    await supabase.from("categories").select("id, slug, kind, image_path, source_handle, visible"),
    "collections",
  ) as Category[];
  const bySlug = () => new Map(categories.map((c) => [c.slug, c]));
  const catalogueIdBySlug = new Map(
    categories.filter((c) => c.kind === "catalogue").map((c) => [c.slug, c.id]),
  );

  // Collections de prix (règle) et de sélection.
  const priceRows = PRICE_COLLECTIONS.map((p) => {
    const rule = p.rule as {
      min_price_cents?: number;
      max_price_cents?: number;
      catalogue?: string;
    };
    const catId = rule.catalogue ? catalogueIdBySlug.get(rule.catalogue) : null;
    const count = artworks.filter(
      (a) =>
        a.status === "available" &&
        (rule.min_price_cents == null || a.price_cents >= rule.min_price_cents) &&
        (rule.max_price_cents == null || a.price_cents <= rule.max_price_cents) &&
        (!catId || a.catalogue_id === catId),
    ).length;
    return { p, count };
  });
  const newRows: Database["public"]["Tables"]["categories"]["Insert"][] = [
    ...priceRows.map(({ p, count }) => ({
      kind: p.kind,
      name: p.name,
      slug: p.slug,
      heading: p.heading ?? p.name,
      rule: p.rule as Json,
      sort_order: p.sort_order,
      source_handle: p.slug,
      visible: count > 0,
    })),
    {
      kind: "selection" as const,
      name: "Nouveautés",
      slug: "nouveautes",
      heading: "Nouveautés : tout juste arrivées !",
      rule: { newest: 30 } as Json,
      sort_order: 30,
      source_handle: "nouveautes",
      visible: true,
    },
    {
      // Bouton « Voir toutes les œuvres » (8.5) et fil d'Ariane « Accueil / Œuvres / … » (9.2).
      kind: "selection" as const,
      name: "Toutes les œuvres",
      slug: "toutes-les-oeuvres",
      heading: "Toutes les œuvres",
      rule: { all: true } as Json,
      sort_order: 31,
      source_handle: "toutes-les-oeuvres",
      visible: true,
    },
  ];

  // Collections d'artistes citées dans le manifeste (couvertures de collection, menus, accueil).
  // Collection vide créée masquée lors d'un import précédent (D19) : à convertir en collection
  // d'artiste si ses œuvres sont arrivées depuis.
  const isPlaceholder = (slug: string) => {
    const c = bySlug().get(slug);
    return !!c && c.kind === "theme" && !c.visible;
  };
  const artistLinks = new Map<string, ManifestItem>();
  for (const m of manifest) {
    const slug = collectionSlug(m.lien);
    if (
      !slug ||
      (bySlug().has(slug) && !isPlaceholder(slug)) ||
      PRICE_COLLECTIONS.some((p) => p.slug === slug)
    )
      continue;
    if (!artistLinks.has(slug) || m.section === "categories") artistLinks.set(slug, m);
  }
  const artistCategoryLinks: { slug: string; artistId: string }[] = [];
  for (const slug of artistLinks.keys()) {
    const artist = artistByKey.get(looseKey(slug));
    const count = artist ? (countByArtist.get(artist.id) ?? 0) : 0;
    // Créée si elle contient des œuvres, ou si un menu / l'accueil y renvoie (masquée si vide).
    if (!count && !usedSlugs.has(slug)) continue;
    newRows.push({
      kind: artist ? ("artiste" as const) : ("theme" as const),
      name: artist?.name ?? humanize(slug),
      slug,
      heading: artist?.name ?? humanize(slug),
      rule: (artist ? { artist_id: artist.id } : { tags: [] }) as Json,
      sort_order: 100,
      source_handle: slug,
      visible: count > 0,
    });
    if (artist && count) artistCategoryLinks.push({ slug, artistId: artist.id });
  }

  const missing = newRows.filter((r) => !bySlug().has(r.slug));
  if (missing.length) {
    must(await supabase.from("categories").insert(missing), "création des collections");
    report.categoriesCreated.push(...missing.map((r) => r.slug));
  }
  for (const r of newRows.filter(
    (x) => x.kind === "artiste" && x.visible && isPlaceholder(x.slug),
  )) {
    must(
      await supabase
        .from("categories")
        .update({ kind: r.kind, name: r.name, heading: r.heading, rule: r.rule, visible: true })
        .eq("slug", r.slug),
      "collection d'artiste",
    );
    report.categoriesCreated.push(`${r.slug} (réactivée)`);
  }
  // Visibilité recalculée pour les collections de prix (le stock évolue).
  for (const r of newRows.filter((x) => x.kind === "prix")) {
    must(
      await supabase.from("categories").update({ visible: r.visible }).eq("slug", r.slug),
      "visibilité",
    );
  }
  categories = must(
    await supabase.from("categories").select("id, slug, kind, image_path, source_handle, visible"),
    "collections",
  ) as Category[];

  // Liens œuvres ↔ collections d'artistes.
  const links = artistCategoryLinks.flatMap(({ slug, artistId }) => {
    const cat = categories.find((c) => c.slug === slug)!;
    return artworks
      .filter((a) => a.artist_id === artistId)
      .map((a) => ({ artwork_id: a.id, category_id: cat.id }));
  });
  for (let i = 0; i < links.length; i += 500) {
    must(
      await supabase.from("artwork_categories").upsert(links.slice(i, i + 500), {
        onConflict: "artwork_id,category_id",
        ignoreDuplicates: true,
      }),
      "liens artistes",
    );
  }

  // Collections vides (art brut, artistes sans œuvre) : masquées.
  const counts = must(
    await supabase.from("v_category_counts").select("slug, total_count"),
    "comptage",
  );
  const countBySlug = new Map(counts.map((c) => [c.slug as string, Number(c.total_count ?? 0)]));
  for (const c of categories.filter((x) => x.kind !== "prix" && x.kind !== "selection")) {
    const visible = (countBySlug.get(c.slug) ?? 0) > 0;
    if (c.visible !== visible) {
      must(await supabase.from("categories").update({ visible }).eq("id", c.id), "visibilité");
      c.visible = visible;
    }
  }
  report.categoriesHidden = categories
    .filter((c) => !c.visible)
    .map((c) => c.slug)
    .sort();

  // Images de collection : categories/<identifiant>.*, puis visuel du manifeste qui y renvoie.
  const imageFor = new Map<string, string>();
  for (const m of manifest) {
    const stem = m.fichier.match(/^categories\/(.+)\.\w+$/)?.[1];
    if (stem && stored.has(m.fichier)) imageFor.set(stem, stored.get(m.fichier)!);
  }
  const fallbackFor = new Map<string, { path: string; source: string }>();
  for (const m of manifest) {
    const slug = collectionSlug(m.lien);
    if (!slug || imageFor.has(slug) || fallbackFor.has(slug) || !stored.has(m.fichier)) continue;
    if (!/^(page-artistes|accueil\/01-header-mega-menu)\//.test(m.fichier)) continue;
    fallbackFor.set(slug, { path: stored.get(m.fichier)!, source: m.fichier });
  }
  for (const c of categories) {
    const keys = [c.slug, c.source_handle].filter((x): x is string => !!x);
    const direct = keys.map((k) => imageFor.get(k)).find(Boolean);
    const fallback = keys.map((k) => fallbackFor.get(k)).find(Boolean);
    let image = direct ?? fallback?.path ?? null;
    let source = direct ? "categories/" : (fallback?.source ?? "");
    if (!image && c.kind === "catalogue") {
      // Aucun visuel fourni : photo en situation d'une œuvre disponible du catalogue (D21).
      const { data } = await supabase
        .from("artwork_images")
        .select("path, artworks!inner(catalogue_id, status)")
        .eq("is_in_situ", true)
        .eq("artworks.catalogue_id", c.id)
        .eq("artworks.status", "available")
        .order("created_at")
        .limit(1);
      const p = data?.[0]?.path;
      if (p) {
        image = `artworks/${p}`;
        source = `photo d'œuvre ${p}`;
      }
    }
    if (c.kind === "catalogue")
      report.catalogueImages.push({ slug: c.slug, source: image ? source : "AUCUNE" });
    // Une image déjà choisie dans l'admin est conservée.
    if (image && !c.image_path) {
      must(
        await supabase.from("categories").update({ image_path: image }).eq("id", c.id),
        "image de collection",
      );
      report.categoryImages++;
    }
  }

  // Visuels d'artistes : page-artistes/NN-<slug>.*, sinon categories/<slug>.*.
  for (const a of artists) {
    if (a.photo_path) continue;
    const key = looseKey(a.slug);
    const m =
      manifest.find(
        (x) =>
          x.fichier.startsWith("page-artistes/") &&
          looseKey(x.fichier.replace(/^page-artistes\/\d+-|\.\w+$/g, "")) === key,
      ) ??
      manifest.find(
        (x) =>
          x.fichier.startsWith("categories/") &&
          looseKey(x.fichier.replace(/^categories\/|\.\w+$/g, "")) === key,
      );
    const p = m && stored.get(m.fichier);
    if (p) {
      must(
        await supabase.from("artists").update({ photo_path: p }).eq("id", a.id),
        "visuel d'artiste",
      );
      report.artistPhotos++;
    }
  }

  return { categories: categories, countBySlug, artists, countByArtist, artworks };
}

// ---------------------------------------------------------------------------
// 3. Accueil et menus (sections 7.3 et 8)
// ---------------------------------------------------------------------------

type Visual = {
  image: string | null;
  image_mobile?: string | null;
  title: string;
  subtitle?: string;
  href: string;
  enabled: boolean;
};

async function buildContent(
  supabase: Db,
  manifest: ManifestItem[],
  stored: Map<string, string>,
  ctx: Awaited<ReturnType<typeof syncCategories>>,
) {
  const visible = new Set(ctx.categories.filter((c) => c.visible).map((c) => c.slug));
  const img = (file: string) => stored.get(file) ?? null;
  const find = (prefix: string) => manifest.find((m) => m.fichier.startsWith(prefix));

  /** Lien /collections/x gardé tel quel ; entrée désactivée si la collection est vide ou absente (D19). */
  function visual(prefix: string, title: string, subtitle?: string, hrefOverride?: string): Visual {
    const m = find(prefix);
    const href = hrefOverride ?? m?.lien ?? "/";
    const slug = collectionSlug(href);
    const enabled = !!m && !!img(m.fichier) && (!slug || visible.has(slug));
    if (!enabled) report.disabledEntries.push(`${title} (${href})`);
    return {
      image: m ? img(m.fichier) : null,
      title,
      ...(subtitle ? { subtitle } : {}),
      href,
      enabled,
    };
  }

  // Visuels de menu tirés du catalogue (photo d'œuvre ou mise en situation), quand le visuel
  // du partenaire manque, porte sa marque ou renvoie vers une collection vide.
  const MENU_ARTWORK_PHOTOS = [
    "ominous-ripples-obey-shepard-fairey/photo-2.jpg",
    "breakfast-level-seconde-ed-samsofy/photo-1.jpg",
    "love-wood-panel-chuck-sperry/photo-1.jpg",
    "justice-woman-obey-shepard-fairey/photo-1.jpg",
    "la-classe-a-dallas-philippe-achermann/photo-2.jpg",
    "zombie-fighter-samsofy/photo-1.jpg",
  ];
  const existingPhotos = new Set(
    must(
      await supabase.from("artwork_images").select("path").in("path", MENU_ARTWORK_PHOTOS),
      "photos des visuels de menu",
    ).map((p) => p.path),
  );
  function artworkVisual(photo: string, title: string, href: string, subtitle?: string): Visual {
    const slug = collectionSlug(href);
    const enabled = existingPhotos.has(photo) && (!slug || visible.has(slug));
    if (!enabled) report.disabledEntries.push(`${title} (${href})`);
    return {
      image: `artworks/${photo}`,
      title,
      ...(subtitle ? { subtitle } : {}),
      href,
      enabled,
    };
  }

  const hero = [1, 2, 3, 4].map((n) => {
    const desktop = manifest.find(
      (m) =>
        new RegExp(`^accueil/03-slideshow-hero/0${n}-`).test(m.fichier) && m.version === "desktop",
    );
    const mobile = manifest.find(
      (m) =>
        new RegExp(`^accueil/03-slideshow-hero/0${n}-`).test(m.fichier) && m.version === "mobile",
    );
    // Diapositives : OBEY, (galerie du partenaire, exclue), Chuck Sperry, Miss.Tic.
    const slides: Record<number, { title: string; href: string }> = {
      1: { title: "OBEY – SHEPARD FAIREY", href: "/collections/obey-shepard-fairey" },
      2: { title: "L'ART CONTEMPORAIN POUR TOUS", href: "/collections/nouveautes" },
      3: { title: "CHUCK SPERRY", href: "/collections/chuck-sperry" },
      4: { title: "MISS.TIC", href: "/collections/miss-tic" },
    };
    const s = slides[n];
    const slug = collectionSlug(s.href);
    const image = desktop ? img(desktop.fichier) : null;
    const enabled = !!image && (!slug || visible.has(slug));
    if (!enabled) report.disabledEntries.push(`Carrousel ${n} : ${s.title}`);
    return {
      image,
      image_mobile: mobile ? img(mobile.fichier) : null,
      title: s.title,
      cta_label: "VOIR LA COLLECTION",
      href: s.href,
      enabled,
    };
  });
  // Deux diapositives tirées du catalogue (œuvres en situation, paysage) à la place de la
  // galerie du partenaire et de Miss.Tic, désactivées : le carrousel garde 4 diapositives (D49).
  const HERO_ARTWORK_SLIDES = [
    {
      at: 1,
      photo: "on-aime-la-vie-moustache-bleue/photo-2.jpg",
      title: "MOUSTACHE BLEUE",
      href: "/collections/moustache-bleue",
    },
    {
      at: 3,
      photo: "cafeinoman-seconde-edition-samsofy/photo-2.jpg",
      title: "SAMSOFY",
      href: "/collections/samsofy",
    },
  ];
  const heroPhotos = new Set(
    must(
      await supabase
        .from("artwork_images")
        .select("path")
        .in(
          "path",
          HERO_ARTWORK_SLIDES.map((s) => s.photo),
        ),
      "photos du carrousel",
    ).map((p) => p.path),
  );
  for (const s of [...HERO_ARTWORK_SLIDES].reverse()) {
    const slug = collectionSlug(s.href);
    const enabled = heroPhotos.has(s.photo) && (!slug || visible.has(slug));
    if (!enabled) report.disabledEntries.push(`Carrousel : ${s.title}`);
    hero.splice(s.at + 1, 0, {
      image: `artworks/${s.photo}`,
      image_mobile: null,
      title: s.title,
      cta_label: "VOIR LA COLLECTION",
      href: s.href,
      enabled,
    });
  }

  const artistsCount = ctx.artists.filter((a) => (ctx.countByArtist.get(a.id) ?? 0) > 0).length;
  const available = ctx.artworks.filter((a) => a.status === "available");
  const minPrice = Math.min(...available.map((a) => a.price_cents));
  const tableauxId = ctx.categories.find((c) => c.slug === "tableaux-contemporains")?.id;
  const perArtistTableaux = new Map<string, number>();
  for (const a of available.filter((x) => x.catalogue_id === tableauxId)) {
    perArtistTableaux.set(a.artist_id, (perArtistTableaux.get(a.artist_id) ?? 0) + 1);
  }
  const featured = [...perArtistTableaux].sort((a, b) => b[1] - a[1])[0];
  const featuredArtist = ctx.artists.find((a) => a.id === featured?.[0]);
  const topArtists = ctx.artists
    .filter((a) => (ctx.countByArtist.get(a.id) ?? 0) > 0)
    .sort((a, b) => (ctx.countByArtist.get(b.id) ?? 0) - (ctx.countByArtist.get(a.id) ?? 0))
    .slice(0, 3);
  const euros = (cents: number) => `${Math.floor(cents / 100)} €`;

  const homeSections: { type: string; content: Record<string, unknown>; enabled?: boolean }[] = [
    { type: "hero", content: { slides: hero } },
    {
      type: "selections",
      content: {
        eyebrow: "– LIVRAISON ASSURÉE –",
        title: "NOS SÉLECTIONS",
        items: [
          visual("accueil/04-selections-noel/01-", "DE L'ART À MOINS DE 60 €"),
          visual("accueil/04-selections-noel/02-", "DES CADEAUX SOUS 350 €"),
          visual("accueil/04-selections-noel/03-", "DES IDÉES SANS LIMITES"),
        ],
      },
    },
    {
      type: "new_arrivals",
      content: {
        title: "NOUVEAUTÉS : TOUT JUSTE ARRIVÉES !",
        limit: 12,
        cta_label: "VOIR TOUTES LES ŒUVRES",
        href: "/collections/toutes-les-oeuvres", // D37
      },
    },
    {
      type: "universes",
      content: {
        title: "EXPLOREZ NOS UNIVERS ARTISTIQUES",
        items: [
          visual("accueil/06-univers-artistiques/01-", "TABLEAUX FIGURATIFS"),
          visual("accueil/06-univers-artistiques/02-", "PORTRAITS PEINTURES"),
          visual("accueil/06-univers-artistiques/03-", "TABLEAUX ABSTRAITS"),
          visual("accueil/06-univers-artistiques/04-", "TABLEAUX STREET-ART"),
          visual("accueil/06-univers-artistiques/05-", "ART BRUT"),
          visual("accueil/06-univers-artistiques/06-", "PEINTURE POP ART"),
        ],
      },
    },
    {
      type: "featured_artist",
      enabled: !!featuredArtist,
      content: {
        eyebrow: "– NOTRE ARTISTE PHARE –",
        title: featuredArtist
          ? `${featuredArtist.name.toUpperCase()}, NOTRE ARTISTE PEINTRE PHARE`
          : "",
        artist_slug: featuredArtist?.slug ?? null,
        catalogue: "tableaux-contemporains",
        limit: 5,
        cta_label: "DÉCOUVRIR LES TABLEAUX",
        href: featuredArtist
          ? `/collections/${featuredArtist.slug}`
          : "/collections/tableaux-contemporains",
      },
    },
    {
      type: "editions",
      content: {
        eyebrow: "– LIMITÉES ET NUMÉROTÉES –",
        title: "LES ÉDITIONS D'ART",
        subtitle: "Découvrez nos éditions",
        href: "/collections/editions-art",
        items: [
          visual("accueil/08-editions-art/01-", "SAMSOFY"),
          visual("accueil/08-editions-art/02-", "ATSUKO ISHII"),
          visual("accueil/08-editions-art/03-", "SHUZ"),
          visual("accueil/08-editions-art/04-", "PHILIPPE ACHERMANN"),
          visual("accueil/08-editions-art/05-", "DUGUDUS"),
        ],
      },
    },
    {
      type: "iconic_artist",
      enabled: visible.has("obey-shepard-fairey"),
      content: {
        eyebrow: "– ICONIQUE –",
        title: "OBEY – SHEPARD FAIREY",
        artist_slug: "obey-shepard-fairey",
        limit: 4,
        cta_label: "DÉCOUVRIR LA COLLECTION",
        href: "/collections/obey-shepard-fairey",
      },
    },
    {
      type: "sculptures",
      content: {
        eyebrow: "– EN MÉTAL, CASSETTES AUDIO, CANETTES ET SPRAY –",
        title: "NOS SCULPTURES & OBJETS D'ART",
        items: [
          visual("accueil/10-sculptures-objets/01-", "MICHADU"),
          visual("accueil/10-sculptures-objets/02-", "MISTER MELODY"),
          visual("accueil/10-sculptures-objets/03-", "ME LATA"),
        ],
      },
    },
    {
      type: "papers",
      content: {
        eyebrow: "– DESSIN, PEINTURE, TEXTE –",
        title: "NOS ŒUVRES SUR PAPIER",
        items: [
          visual("accueil/11-oeuvres-sur-papier/01-", "L'OISEAU NOIR"),
          visual("accueil/11-oeuvres-sur-papier/02-", "CYRIL REGUERRE"),
          visual("accueil/11-oeuvres-sur-papier/03-", "MOUSTACHE BLEUE"),
          visual("accueil/11-oeuvres-sur-papier/04-", "KATSUKO KUROYA"),
          visual("accueil/11-oeuvres-sur-papier/05-", "FLOREPEA"),
        ],
      },
    },
    {
      type: "arguments",
      content: {
        // Pas la photo de la galerie du partenaire (D22) : une œuvre du catalogue en situation (D24).
        background: "artworks/ominous-ripples-obey-shepard-fairey/photo-2.jpg",
        // Chiffres calculés sur le catalogue importé : rien d'inventé (règle 4).
        blocks: [
          {
            title: `PLUS DE ${Math.floor(artistsCount / 10) * 10} ARTISTES`,
            paragraphs: [
              `${artistsCount} artistes contemporains, du street art à la photographie, de la peinture à la sculpture.`,
              "Des signatures reconnues comme des talents à découvrir.",
            ],
            cta_label: "DÉCOUVRIR NOS ARTISTES",
            href: "/artistes",
          },
          {
            title: "ŒUVRES AUTHENTIFIÉES",
            // Carte de gauche : une œuvre du catalogue (sans image, le logo Art Éclat).
            image: "artworks/justice-woman-obey-shepard-fairey/photo-1.jpg",
            paragraphs: [
              "Chaque œuvre est accompagnée de son certificat d'authenticité.",
              "Il est aussi disponible dans votre espace client.",
            ],
            cta_label: "EN SAVOIR PLUS",
            href: "/pages/qui-sommes-nous",
          },
          {
            title: `À PARTIR DE ${euros(minPrice)}`,
            image: "artworks/have-fun-atsuko-ishii/photo-1.jpg",
            paragraphs: [
              "Des éditions d'art aux pièces uniques de grand format, il y a une œuvre pour chaque budget.",
              "Les petits formats et les éditions limitées sont parfaits pour commencer une collection.",
            ],
            cta_label: "VOIR LES PETITS PRIX",
            href: "/collections/un-noel-a-moins-de-50",
          },
          {
            // Pas de mention du moyen de paiement avant la commande (D34).
            title: "PAYER EN TOUTE SÉRÉNITÉ",
            image: "artworks/love-wood-panel-chuck-sperry/photo-2.jpg",
            paragraphs: [
              "Votre œuvre est réservée à votre nom pendant {{reservation_days}} jours dès la commande, le temps de régler votre achat en toute sécurité.",
              "Après réception, vous disposez de 14 jours pour changer d'avis, directement en ligne.",
            ],
            cta_label: "COMMENT ÇA MARCHE",
            href: "/pages/paiement-securise",
          },
        ],
      },
    },
    {
      type: "about",
      content: {
        title: "ART ÉCLAT, GALERIE D'ART CONTEMPORAIN EN LIGNE",
        image: "artworks/j-aime-le-chaos-l-oiseau-noir/photo-2.jpg",
        // Art Éclat est intermédiaire en dépôt-vente (D24) ; pas de phrase sur le partenaire (D23).
        paragraphs: [
          "Art Éclat fait le lien entre des artistes contemporains et les amateurs d'art, où qu'ils vivent. Nous sélectionnons des œuvres originales et des éditions limitées que leurs artistes nous confient : peinture, street art, pop art, photographie, dessin et sculpture.",
          "Nous nous occupons de tout : la vente, le paiement sécurisé, l'emballage et l'expédition assurée. Chaque œuvre est accompagnée de son certificat d'authenticité.",
        ],
        cta_label: "EN SAVOIR PLUS",
        href: "/pages/qui-sommes-nous",
      },
    },
    {
      type: "how_to_buy",
      content: {
        title: "COMMENT ACHETER EN 3 ÉTAPES",
        steps: [
          {
            title: "Choisissez votre œuvre",
            text: "Parcourez nos collections et ajoutez l'œuvre de votre choix au panier.",
          },
          {
            title: "Commandez, elle est réservée à votre nom",
            text: "Dès la commande, l'œuvre est retirée de la vente pendant {{reservation_days}} jours.",
          },
          {
            title: "Réglez en toute sécurité, nous expédions",
            text: "Dès réception de votre paiement, votre œuvre est emballée et expédiée, assurée.",
          },
        ],
        cta_label: "Tout savoir sur le paiement",
        href: "/pages/paiement-securise",
      },
    },
    {
      type: "instagram",
      enabled: false,
      content: { title: "SUIVEZ-NOUS SUR INSTAGRAM", limit: 6 },
    },
    { type: "reviews", enabled: false, content: { title: "ILS NOUS ONT FAIT CONFIANCE" } },
    {
      type: "faq",
      content: {
        title: "VOS QUESTIONS",
        // Annexe 24.3 ; {{…}} remplacés à l'affichage par les valeurs de settings.shop.
        items: [
          {
            question: "Comment se passe le paiement ?",
            answer:
              "Vous choisissez votre moyen de paiement à la dernière étape de la commande. Votre œuvre est aussitôt réservée à votre nom et vous recevez toutes les informations par e-mail. Dès réception du paiement, nous confirmons et expédions votre œuvre.",
            href: "/pages/paiement-securise",
          },
          {
            question: "Combien de temps l'œuvre m'est-elle réservée ?",
            answer:
              "{{reservation_days}} jours à compter de la commande. La date limite exacte figure sur votre page de commande et dans nos e-mails.",
          },
          {
            question: "Quels sont les frais et délais de livraison ?",
            answer:
              "Forfait de {{shipping_price}} par commande, quel que soit le nombre d'œuvres. Expédition sous {{shipping_delay}} après réception du paiement, livraison assurée.",
          },
          {
            question: "Les œuvres sont-elles authentiques ?",
            answer:
              "Oui. Chaque œuvre est accompagnée d'un certificat d'authenticité numéroté, également disponible dans votre espace client.",
          },
          {
            question: "Puis-je changer d'avis ?",
            answer:
              "Oui, vous disposez de 14 jours après réception. Utilisez le lien « Renoncer au contrat ici » en bas de chaque page ou dans votre espace client.",
          },
        ],
      },
    },
    // Textes éditoriaux à rédiger en phase 10 : section désactivée en attendant.
    {
      type: "seo_text",
      enabled: false,
      content: { title: "ART ÉCLAT, GALERIE D'ART CONTEMPORAIN EN LIGNE", items: [] },
    },
  ];

  const link = (label: string, href: string) => ({
    label,
    href,
    enabled: !collectionSlug(href) || visible.has(collectionSlug(href)!),
  });
  const catalogueLinks = Object.values(CATALOGUE_DIRS).map((slug) => {
    const c = ctx.categories.find((x) => x.slug === slug);
    const labels: Record<string, string> = {
      "tableaux-contemporains": "Tableaux",
      "editions-art": "Éditions d'art",
      sculpture: "Sculptures et supports atypiques",
      "dessin-sur-papier": "Dessins (œuvres sur papier)",
      photo: "Photographies",
    };
    return link(labels[slug] ?? c?.slug ?? slug, `/collections/${slug}`);
  });

  const headerMenus = [
    {
      label: "LES ŒUVRES",
      href: "/collections/toutes-les-oeuvres",
      columns: [{ title: null, links: catalogueLinks }],
      visuals: [
        visual(
          "accueil/01-header-mega-menu/01-",
          "SCULPTEUR : MICHADU",
          "Un artiste à collectionner",
        ),
        artworkVisual(
          "ominous-ripples-obey-shepard-fairey/photo-2.jpg",
          "ÉDITIONS D'ART",
          "/collections/editions-art",
          "Pour des budgets encore plus accessibles",
        ),
        artworkVisual(
          "breakfast-level-seconde-ed-samsofy/photo-1.jpg",
          "PHOTOGRAPHIES",
          "/collections/photo",
          "Des tirages d'art en édition limitée",
        ),
      ],
    },
    {
      label: "TABLEAUX",
      href: "/collections/tableaux-contemporains",
      columns: [
        {
          title: "DES ENVIES",
          links: [
            link("Envie de couleurs", "/collections/tableaux-colores"),
            link("Abstraits", "/collections/tableaux-abstraits"),
            link("Street art", "/collections/tableaux-street-art"),
            link("Moins de 300 €", "/collections/tableaux-moins-de-300"),
          ],
        },
      ],
      visuals: [
        visual(
          "accueil/01-header-mega-menu/03-",
          "PETIT FORMAT",
          "Découvrez notre sélection de petits formats",
        ),
        visual(
          "accueil/01-header-mega-menu/04-",
          "MOYEN FORMAT",
          "Découvrez notre sélection de moyens formats",
        ),
        visual("accueil/01-header-mega-menu/05-", "GRAND FORMAT"),
        visual("accueil/01-header-mega-menu/06-", "TRÈS GRAND FORMAT"),
      ],
    },
    {
      label: "ÉDITIONS D'ART",
      href: "/collections/editions-art",
      columns: [
        {
          title: "DES ÉDITIONS LIMITÉES",
          links: [
            link("À moins de 50 €", "/collections/editions-moins-de-50"),
            link("À moins de 100 €", "/collections/editions-moins-de-100"),
          ],
        },
      ],
      visuals: [
        // Miss.Tic n'a pas d'œuvre importée (D19) : remplacée par OBEY.
        artworkVisual(
          "love-wood-panel-chuck-sperry/photo-1.jpg",
          "CHUCK SPERRY",
          "/collections/chuck-sperry",
          "Présent dans les musées",
        ),
        artworkVisual(
          "justice-woman-obey-shepard-fairey/photo-1.jpg",
          "OBEY – SHEPARD FAIREY",
          "/collections/obey-shepard-fairey",
          "Une icône du street art",
        ),
        artworkVisual(
          "la-classe-a-dallas-philippe-achermann/photo-2.jpg",
          "DES SIGNATURES D'ARTISTES",
          "/collections/editions-moins-de-100",
          "Pour les plus petits budgets",
        ),
      ],
    },
    {
      label: "NOS ARTISTES",
      href: "/artistes",
      columns: [
        {
          title: null,
          links: [
            { label: "Tous les artistes", href: "/artistes", enabled: true },
            ...topArtists.map((a) => ({
              label: a.name,
              href: `/artistes/${a.slug}`,
              enabled: true,
            })),
          ],
        },
      ],
      visuals: [
        visual("accueil/01-header-mega-menu/10-", "SCIMOC", "Nouvelles toiles"),
        visual("accueil/01-header-mega-menu/11-", "THIERRY RASINE"),
        // Pascale Jacquemond n'a pas d'œuvre importée (D19) : remplacée par Samsofy.
        artworkVisual(
          "zombie-fighter-samsofy/photo-1.jpg",
          "SAMSOFY",
          "/collections/samsofy",
          "Photographe",
        ),
      ],
    },
    {
      label: "CARTE CADEAU",
      href: "/carte-cadeau",
      text: "Offrez une œuvre au choix : une carte cadeau de 50 à 500 €, valable sur tout le site.",
      columns: [
        {
          title: null,
          links: [{ label: "Offrir une carte cadeau", href: "/carte-cadeau", enabled: true }],
        },
      ],
      // Le visuel du partenaire porte sa marque (D22) : carte générée à partir du logo, puis
      // deux idées de cadeaux (visuels de la section « Nos sélections »).
      visuals: [
        {
          image: `${BUCKET}/${GIFT_CARD_VISUAL}`,
          title: "LA CARTE CADEAU ART ÉCLAT",
          subtitle: "De 50 à 500 €, valable sur tout le site",
          href: "/carte-cadeau",
          enabled: true,
        },
        visual("accueil/04-selections-noel/02-", "DES CADEAUX SOUS 350 €"),
        visual("accueil/04-selections-noel/01-", "DE L'ART À MOINS DE 60 €"),
      ],
    },
  ];

  const footerMenus = [
    {
      label: "ART ÉCLAT",
      links: [
        { label: "Qui sommes-nous", href: "/pages/qui-sommes-nous" },
        { label: "Comment acheter", href: "/pages/comment-acheter" },
        { label: "Paiement sécurisé", href: "/pages/paiement-securise" },
        { label: "Livraison", href: "/pages/livraison" },
        { label: "FAQ", href: "/faq" },
        { label: "Contact", href: "/contact" },
      ],
    },
    {
      label: "ARTISTES",
      links: [
        { label: "Tous les artistes", href: "/artistes" },
        { label: "Artistes peintres", href: "/collections/tableaux-contemporains" },
        { label: "Photographes", href: "/collections/photo" },
        { label: "Sculpteurs", href: "/collections/sculpture" },
        { label: "Éditions d'art", href: "/collections/editions-art" },
      ],
    },
    {
      label: "GALERIES THÉMATIQUES",
      links: [
        link("Tableaux abstraits", "/collections/tableaux-abstraits"),
        link("Street art", "/collections/tableaux-street-art"),
        link("Grands formats", "/collections/grand-format"),
        link("Pop art", "/collections/pop-art"),
      ],
    },
    {
      label: "INFORMATIONS LÉGALES",
      links: [
        { label: "CGV", href: "/legal/cgv" },
        { label: "Mentions légales", href: "/legal/mentions-legales" },
        { label: "Confidentialité", href: "/legal/confidentialite" },
        { label: "Cookies", href: "/legal/cookies" },
        { label: "Renoncer au contrat ici", href: "/retractation" },
      ],
    },
  ];

  report.toReplace.push(
    "Menu « Carte cadeau » : visuel généré à partir du logo (celui du partenaire porte sa marque), à remplacer par une photo si souhaité.",
    "Pied de page « Tableaux pour salon » (spec 7.6) remplacé par « Pop art » : aucune règle ne permet de savoir quelles œuvres conviennent à un salon.",
  );

  if (dryRun) {
    report.content = "simulation : contenus non écrits";
    return;
  }
  const existingHome = must(await supabase.from("home_sections").select("id"), "accueil");
  const existingMenus = must(await supabase.from("menus").select("id"), "menus");
  if (existingHome.length && !resetContent) {
    report.content =
      "Accueil et menus déjà présents : conservés (relancer avec --reset-content pour les régénérer).";
    return;
  }
  if (resetContent) {
    must(
      await supabase.from("home_sections").delete().not("id", "is", null),
      "suppression accueil",
    );
    must(await supabase.from("menus").delete().not("id", "is", null), "suppression menus");
  } else if (existingMenus.length) {
    report.content = "Menus déjà présents : conservés.";
  }
  must(
    await supabase.from("home_sections").insert(
      homeSections.map((s, i) => ({
        type: s.type,
        position: i,
        enabled: s.enabled ?? true,
        content: s.content as unknown as NonNullable<Json>,
      })),
    ),
    "accueil",
  );
  if (!existingMenus.length || resetContent) {
    must(
      await supabase.from("menus").insert([
        ...headerMenus.map((m, i) => ({
          location: "header",
          position: i,
          content: m as unknown as NonNullable<Json>,
        })),
        ...footerMenus.map((m, i) => ({
          location: "footer",
          position: i,
          content: m as unknown as NonNullable<Json>,
        })),
      ]),
      "menus",
    );
  }
  report.content = `${homeSections.length} sections d'accueil, ${headerMenus.length} menus d'en-tête et ${footerMenus.length} colonnes de pied de page créés.`;
}

// ---------------------------------------------------------------------------

async function main() {
  const started = Date.now();
  console.log(`Import des images du site${dryRun ? " (simulation)" : ""}`);
  const manifest = JSON.parse(
    await fs.readFile(path.join(ROOT, "manifest.json"), "utf8"),
  ) as ManifestItem[];
  const supabase = dryRun ? null : db();
  const stored = await uploadFiles(supabase);

  if (supabase) {
    const gift = await giftCardVisual();
    await withRetry(async () => {
      const { error } = await supabase.storage.from(BUCKET).upload(GIFT_CARD_VISUAL, gift, {
        contentType: "image/jpeg",
        cacheControl: "31536000",
        upsert: true,
      });
      if (error) throw new Error(error.message);
    });

    // Collections citées par un menu ou une section d'accueil.
    const used = new Set(
      manifest
        .filter((m) => /^accueil\/|^page-artistes\/0[1-4]-/.test(m.fichier))
        .map((m) => collectionSlug(m.lien))
        .filter((s): s is string => !!s),
    );
    for (const s of ["obey-shepard-fairey", "chuck-sperry", "miss-tic"]) used.add(s);
    const ctx = await syncCategories(supabase, manifest, stored, used);
    await buildContent(supabase, manifest, stored, ctx);
  }

  const mo = (n: number) =>
    `${(n / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
  const lines = [
    "# Rapport d'import des images du site",
    "",
    `Généré le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}${dryRun ? " — **simulation**" : ""}. Durée : ${Math.round((Date.now() - started) / 1000)} s.`,
    "",
    "| | Nombre |",
    "|---|---:|",
    `| Images envoyées | ${report.uploaded} |`,
    `| Images déjà à jour | ${report.skipped} |`,
    `| Images exclues | ${report.excluded.length} |`,
    `| Poids : origine → envoyé | ${mo(report.bytesIn)} → ${mo(report.bytesOut)} |`,
    `| Collections créées | ${report.categoriesCreated.length} |`,
    `| Images de collection renseignées | ${report.categoryImages} |`,
    `| Visuels d'artistes renseignés | ${report.artistPhotos} |`,
    `| Erreurs | ${report.errors.length} |`,
    "",
    `Contenus : ${report.content || "—"}`,
    "",
    "## Images des 5 catalogues",
    "",
    ...report.catalogueImages.map((c) => `- \`${c.slug}\` : ${c.source}`),
    "",
  ];
  if (report.errors.length)
    lines.push("## Erreurs", "", ...report.errors.map((e) => `- \`${e.file}\` : ${e.message}`), "");
  lines.push(
    "## Images exclues (non envoyées)",
    "",
    ...report.excluded.map((e) => `- \`${e.file}\` : ${e.reason}`),
    "",
  );
  if (report.categoriesCreated.length)
    lines.push(
      "## Collections créées",
      "",
      report.categoriesCreated.map((s) => `\`${s}\``).join(" · "),
      "",
    );
  if (report.categoriesHidden.length) {
    lines.push(
      "## Collections masquées (aucune œuvre)",
      "",
      report.categoriesHidden.map((s) => `\`${s}\``).join(" · "),
      "",
    );
  }
  if (report.disabledEntries.length) {
    lines.push(
      "## Entrées d'accueil et de menu désactivées",
      "",
      "Elles renvoient vers une collection vide ou n'ont pas de visuel. À réactiver dans l'admin quand des œuvres seront ajoutées.",
      "",
      ...[...new Set(report.disabledEntries)].map((d) => `- ${d}`),
      "",
    );
  }
  if (report.toReplace.length)
    lines.push(
      "## À remplacer ou valider par le propriétaire",
      "",
      ...report.toReplace.map((d) => `- ${d}`),
      "",
    );
  await fs.writeFile(REPORT, lines.join("\n"), "utf8");
  console.log(`Terminé. Rapport : ${path.relative(process.cwd(), REPORT)}`);
}

main().catch((err: unknown) => {
  console.error("\nErreur :", err instanceof Error ? err.message : err);
  process.exit(1);
});
