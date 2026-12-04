/**
 * Import des catalogues d'œuvres (spec 18.1) : npm run import:catalogues [-- options]
 *   --dry-run           analyse seulement : rien n'est écrit (ni base, ni Storage)
 *   --only "1 - Tableaux"  un seul dossier de catalogue
 *   --skip-images       ne traite pas les photos
 *
 * Idempotent : clé = URL d'origine (artworks.source_url). Relancer ne crée aucun doublon.
 * Une œuvre déjà importée garde son slug et son état de vente (statut, stock, réservation) :
 * après le premier import, c'est le site qui fait foi (D18).
 * Rapport : docs/import-report.md.
 */
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs/promises";
import path from "node:path";
import type { Database, Json } from "@/lib/database.types";
import {
  CATALOGUE_DIRS,
  FORMAT_COLLECTIONS,
  THEME_COLLECTIONS,
  formatCollection,
  themesForTags,
} from "@/lib/import/collections";
import {
  altText,
  normalizeArtistName,
  parseFiche,
  slugify,
  type Fiche,
  type ParsedArtwork,
} from "@/lib/import/fiche";
import { processImage, retryingFetch, runPool, withRetry } from "./lib/images";

const ROOT = path.resolve("ressources/catalogues");
const REPORT = path.resolve("docs/import-report.md");
const BUCKET = "artworks";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const skipImages = args.includes("--skip-images");
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

type Entry = {
  dir: string; // chemin relatif, pour le rapport
  absDir: string;
  catalogueSlug: string;
  fiche: Fiche;
  parsed: ParsedArtwork;
  photos: { n: number; file: string }[];
  extraCatalogues: string[];
};

type Report = {
  created: number;
  updated: number;
  ignored: { dir: string; reason: string }[];
  artistsCreated: string[];
  photosUploaded: number;
  photosSkipped: number;
  bytesIn: number;
  bytesOut: number;
  errors: { dir: string; message: string }[];
  warnings: { dir: string; message: string }[];
  duplicates: { url: string; dirs: string[] }[];
  missing: { dir: string; fields: string[] }[];
};

const report: Report = {
  created: 0,
  updated: 0,
  ignored: [],
  artistsCreated: [],
  photosUploaded: 0,
  photosSkipped: 0,
  bytesIn: 0,
  bytesOut: 0,
  errors: [],
  warnings: [],
  duplicates: [],
  missing: [],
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

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what} : ${res.error.message}`);
  return res.data as T;
}

// ---------------------------------------------------------------------------
// 1. Lecture des fiches
// ---------------------------------------------------------------------------

async function readEntries(): Promise<Entry[]> {
  const entries: Entry[] = [];
  const byUrl = new Map<string, Entry>();
  const catalogueDirs = (await fs.readdir(ROOT, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const catDir of catalogueDirs) {
    if (only && catDir !== only) continue;
    const catalogueSlug = CATALOGUE_DIRS[catDir];
    if (!catalogueSlug) {
      report.ignored.push({ dir: catDir, reason: "dossier de catalogue inconnu (tableau 18.1.1)" });
      continue;
    }
    const artworkDirs = (await fs.readdir(path.join(ROOT, catDir), { withFileTypes: true }))
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    for (const name of artworkDirs) {
      const absDir = path.join(ROOT, catDir, name);
      const dir = `${catDir}/${name}`;
      let fiche: Fiche;
      try {
        fiche = JSON.parse(await fs.readFile(path.join(absDir, "fiche.json"), "utf8")) as Fiche;
      } catch {
        report.ignored.push({ dir, reason: "fiche.json absent ou illisible" });
        continue;
      }
      if (!fiche.url || !fiche.titre || !fiche.artiste) {
        report.ignored.push({ dir, reason: "URL, titre ou artiste manquant" });
        continue;
      }
      const existing = byUrl.get(fiche.url);
      if (existing) {
        // Même œuvre dans deux catalogues : une seule fiche, reliée aux deux (D20).
        if (existing.catalogueSlug !== catalogueSlug) existing.extraCatalogues.push(catalogueSlug);
        const dup = report.duplicates.find((d) => d.url === fiche.url);
        if (dup) dup.dirs.push(dir);
        else report.duplicates.push({ url: fiche.url, dirs: [existing.dir, dir] });
        continue;
      }
      const files = await fs.readdir(absDir);
      const photos = files
        .map((f) => ({ file: f, m: f.match(/^photo-(\d+)\.(jpe?g|png|webp)$/i) }))
        .filter((x): x is { file: string; m: RegExpMatchArray } => !!x.m)
        .map((x) => ({ n: Number(x.m[1]), file: x.file }))
        .sort((a, b) => a.n - b.n);

      const parsed = parseFiche(fiche);
      const entry: Entry = {
        dir,
        absDir,
        catalogueSlug,
        fiche,
        parsed,
        photos,
        extraCatalogues: [],
      };
      byUrl.set(fiche.url, entry);
      entries.push(entry);

      for (const w of parsed.warnings) report.warnings.push({ dir, message: w });
      const missing = [
        !parsed.widthCm && "dimensions",
        !parsed.format && "format",
        !parsed.technique && "technique",
        !photos.length && "photo",
      ].filter((x): x is string => !!x);
      if (missing.length) report.missing.push({ dir, fields: missing });
    }
  }
  return entries;
}

// ---------------------------------------------------------------------------
// 2. Collections, artistes
// ---------------------------------------------------------------------------

async function ensureCollections(supabase: ReturnType<typeof db>) {
  const rows = [...FORMAT_COLLECTIONS, ...THEME_COLLECTIONS].map((c) => ({
    kind: c.kind,
    name: c.name,
    slug: c.slug,
    heading: c.heading ?? c.name,
    rule: c.rule as Json,
    sort_order: c.sort_order,
    source_handle: c.slug,
  }));
  // ignoreDuplicates : une collection déjà présente garde les textes modifiés dans l'admin.
  must(
    await supabase.from("categories").upsert(rows, { onConflict: "slug", ignoreDuplicates: true }),
    "collections",
  );
  const all = must(
    await supabase.from("categories").select("id, slug, kind"),
    "lecture des collections",
  );
  return new Map(all.map((c) => [c.slug, c.id]));
}

async function ensureArtists(supabase: ReturnType<typeof db>, entries: Entry[]) {
  const existing = must(
    await supabase.from("artists").select("id, name, slug, bio_html"),
    "lecture des artistes",
  );
  const byKey = new Map(existing.map((a) => [normalizeArtistName(a.name), a]));
  const usedSlugs = new Set(existing.map((a) => a.slug));

  const toCreate = new Map<string, { name: string; slug: string; bio_html: string | null }>();
  for (const e of entries) {
    const key = normalizeArtistName(e.parsed.artistName);
    if (byKey.has(key) || toCreate.has(key)) continue;
    let slug = slugify(e.parsed.artistName) || "artiste";
    for (let i = 2; usedSlugs.has(slug); i++) slug = `${slugify(e.parsed.artistName)}-${i}`;
    usedSlugs.add(slug);
    toCreate.set(key, { name: e.parsed.artistName, slug, bio_html: null });
  }
  // Biographie : la première trouvée, si l'artiste n'en a pas encore.
  for (const e of entries) {
    if (!e.parsed.artistBioHtml) continue;
    const key = normalizeArtistName(e.parsed.artistName);
    const c = toCreate.get(key);
    if (c && !c.bio_html) c.bio_html = e.parsed.artistBioHtml;
  }

  if (toCreate.size && !dryRun) {
    const created = must(
      await supabase
        .from("artists")
        .insert([...toCreate.values()])
        .select("id, name, slug, bio_html"),
      "création des artistes",
    );
    for (const a of created) byKey.set(normalizeArtistName(a.name), a);
  }
  report.artistsCreated = [...toCreate.values()].map((a) => a.name).sort();

  // Artistes existants sans biographie.
  if (!dryRun) {
    for (const a of existing.filter((x) => !x.bio_html)) {
      const bio = entries.find(
        (e) =>
          normalizeArtistName(e.parsed.artistName) === normalizeArtistName(a.name) &&
          e.parsed.artistBioHtml,
      )?.parsed.artistBioHtml;
      if (bio)
        must(await supabase.from("artists").update({ bio_html: bio }).eq("id", a.id), "biographie");
    }
  }
  return byKey;
}

// ---------------------------------------------------------------------------
// 3. Œuvres, formats, collections, photos
// ---------------------------------------------------------------------------

async function main() {
  const started = Date.now();
  console.log(`Import des catalogues${dryRun ? " (simulation)" : ""}${only ? ` — ${only}` : ""}`);
  const entries = await readEntries();
  console.log(`${entries.length} œuvres lues.`);

  if (dryRun) {
    report.artistsCreated = [...new Set(entries.map((e) => e.parsed.artistName))];
    await writeReport(entries, started);
    console.log(`Simulation terminée. Rapport : ${path.relative(process.cwd(), REPORT)}`);
    return;
  }

  const supabase = db();
  const categoryIds = await ensureCollections(supabase);
  const artists = await ensureArtists(supabase, entries);

  // Œuvres déjà présentes (clé = source_url).
  const existing = new Map<string, { id: string; slug: string }>();
  for (let from = 0; ; from += 1000) {
    const page = must(
      await supabase
        .from("artworks")
        .select("id, slug, source_url")
        .not("source_url", "is", null)
        .range(from, from + 999),
      "lecture des œuvres",
    );
    for (const a of page) existing.set(a.source_url as string, { id: a.id, slug: a.slug });
    if (page.length < 1000) break;
  }
  const usedSlugs = new Set(
    must(await supabase.from("artworks").select("slug"), "lecture des slugs").map((a) => a.slug),
  );

  // Slugs : conservés pour une œuvre connue, sinon titre-artiste rendu unique.
  const slugOf = new Map<Entry, string>();
  for (const e of entries) {
    const known = existing.get(e.fiche.url);
    if (known) {
      slugOf.set(e, known.slug);
      continue;
    }
    const base = slugify(`${e.parsed.title}-${e.parsed.artistName}`) || "oeuvre";
    let slug = base;
    for (let i = 2; usedSlugs.has(slug); i++) slug = `${base}-${i}`;
    usedSlugs.add(slug);
    slugOf.set(e, slug);
  }

  // Upsert par lots de 50.
  const idOf = new Map<Entry, string>();
  for (let i = 0; i < entries.length; i += 50) {
    const batch = entries.slice(i, i + 50);
    const fresh = batch.filter((e) => !existing.has(e.fiche.url));
    const known = batch.filter((e) => existing.has(e.fiche.url));
    const row = (e: Entry) => {
      const p = e.parsed;
      const artist = artists.get(normalizeArtistName(p.artistName));
      const catalogueId = categoryIds.get(e.catalogueSlug);
      if (!artist || !catalogueId) throw new Error(`${e.dir} : artiste ou catalogue introuvable`);
      return {
        slug: slugOf.get(e)!,
        title: p.title,
        artist_id: artist.id,
        catalogue_id: catalogueId,
        kind: p.kind,
        edition_size: p.editionSize,
        edition_number: p.editionNumber,
        type_label: p.typeLabel,
        technique: p.technique,
        support: p.support,
        signature: p.signature,
        colors: p.colors,
        style: p.style,
        subject: p.subject,
        width_cm: p.widthCm,
        height_cm: p.heightCm,
        depth_cm: p.depthCm,
        format: p.format,
        orientation: p.orientation,
        price_cents: p.priceCents,
        compare_at_cents: p.compareAtCents,
        reference: p.reference,
        certificate_number: p.reference,
        description_html: p.descriptionHtml,
        accordions: p.accordions as unknown as Json,
        tags: p.tags,
        source_url: e.fiche.url,
      };
    };
    if (fresh.length) {
      const inserted = must(
        await supabase
          .from("artworks")
          .insert(fresh.map((e) => ({ ...row(e), status: e.parsed.status, stock: e.parsed.stock })))
          .select("id, source_url"),
        "création des œuvres",
      );
      for (const a of inserted) {
        const e = fresh.find((x) => x.fiche.url === a.source_url)!;
        idOf.set(e, a.id);
      }
      report.created += inserted.length;
    }
    for (const e of known) {
      const id = existing.get(e.fiche.url)!.id;
      // Pas de statut ni de stock : l'état de vente appartient au site (D18).
      must(await supabase.from("artworks").update(row(e)).eq("id", id), `mise à jour ${e.dir}`);
      idOf.set(e, id);
      report.updated++;
    }
    process.stdout.write(`\rŒuvres : ${Math.min(i + 50, entries.length)}/${entries.length}`);
  }
  process.stdout.write("\n");

  // Formats de tirage (D14).
  const variants = entries.flatMap((e) =>
    e.parsed.printFormats.map((f, position) => ({
      artwork_id: idOf.get(e)!,
      label: f.label,
      width_cm: f.width_cm,
      height_cm: f.height_cm,
      finish: f.finish,
      price_cents: f.price_cents,
      sku: f.sku,
      position,
      enabled: f.enabled,
    })),
  );
  for (let i = 0; i < variants.length; i += 200) {
    must(
      await supabase
        .from("artwork_variants")
        .upsert(variants.slice(i, i + 200), { onConflict: "artwork_id,label" }),
      "formats de tirage",
    );
  }

  // Collections : catalogue secondaire, format, thèmes (18.4). Les liens existants sont conservés.
  const links: { artwork_id: string; category_id: string }[] = [];
  for (const e of entries) {
    const artworkId = idOf.get(e)!;
    const slugs = [
      ...e.extraCatalogues,
      formatCollection(e.parsed.format),
      ...themesForTags(e.parsed.tags),
    ].filter((s): s is string => !!s);
    for (const s of new Set(slugs)) {
      const categoryId = categoryIds.get(s);
      if (categoryId) links.push({ artwork_id: artworkId, category_id: categoryId });
    }
  }
  for (let i = 0; i < links.length; i += 500) {
    must(
      await supabase.from("artwork_categories").upsert(links.slice(i, i + 500), {
        onConflict: "artwork_id,category_id",
        ignoreDuplicates: true,
      }),
      "liens œuvres-collections",
    );
  }
  console.log(`${variants.length} formats de tirage, ${links.length} liens vers les collections.`);

  if (!skipImages) await importPhotos(supabase, entries, idOf, slugOf);

  await writeReport(entries, started);
  console.log(
    `Terminé en ${Math.round((Date.now() - started) / 1000)} s. Rapport : ${path.relative(process.cwd(), REPORT)}`,
  );
}

async function importPhotos(
  supabase: ReturnType<typeof db>,
  entries: Entry[],
  idOf: Map<Entry, string>,
  slugOf: Map<Entry, string>,
) {
  type Job = { e: Entry; n: number; file: string };
  const jobs: Job[] = entries.flatMap((e) => e.photos.map((p) => ({ e, ...p })));
  const rows = new Map<Entry, Database["public"]["Tables"]["artwork_images"]["Insert"][]>();
  // Objets déjà présents : nom → taille, par dossier d'œuvre.
  const listed = new Map<string, Map<string, number>>();
  let done = 0;

  async function existingSizes(slug: string) {
    let m = listed.get(slug);
    if (!m) {
      const { data } = await supabase.storage.from(BUCKET).list(slug, { limit: 100 });
      m = new Map(
        (data ?? []).map((o) => [
          o.name,
          Number((o.metadata as { size?: number } | null)?.size ?? -1),
        ]),
      );
      listed.set(slug, m);
    }
    return m;
  }

  await runPool(jobs, 4, async ({ e, n, file }) => {
    const slug = slugOf.get(e)!;
    try {
      const src = await fs.readFile(path.join(e.absDir, file));
      const img = await processImage(src);
      const name = `photo-${n}.${img.ext}`;
      const objectPath = `${slug}/${name}`;
      report.bytesIn += src.length;
      report.bytesOut += img.buffer.length;

      const sizes = await existingSizes(slug);
      if (sizes.get(name) === img.buffer.length) {
        report.photosSkipped++;
      } else {
        await withRetry(async () => {
          const { error } = await supabase.storage.from(BUCKET).upload(objectPath, img.buffer, {
            contentType: img.contentType,
            cacheControl: "31536000",
            upsert: true,
          });
          if (error) throw new Error(error.message);
        });
        report.photosUploaded++;
      }
      const inSitu = n === 2 && e.parsed.hasInSituPhoto;
      const list = rows.get(e) ?? [];
      list.push({
        artwork_id: idOf.get(e)!,
        path: objectPath,
        width: img.width,
        height: img.height,
        alt: altText(e.parsed, inSitu),
        position: n - 1,
        is_in_situ: inSitu,
      });
      rows.set(e, list);
    } catch (err) {
      report.errors.push({
        dir: `${e.dir}/${file}`,
        message: err instanceof Error ? err.message : String(err),
      });
    }
    done++;
    if (done % 10 === 0 || done === jobs.length)
      process.stdout.write(`\rPhotos : ${done}/${jobs.length}`);
  });
  process.stdout.write("\n");

  const all = [...rows.values()].flat();
  for (let i = 0; i < all.length; i += 300) {
    must(
      await supabase
        .from("artwork_images")
        .upsert(all.slice(i, i + 300), { onConflict: "artwork_id,path" }),
      "fiches photos",
    );
  }
  // Une photo dont l'extension a changé laisse une ligne orpheline : on la retire.
  for (const [e, list] of rows) {
    const keep = list.map((r) => r.path);
    must(
      await supabase
        .from("artwork_images")
        .delete()
        .eq("artwork_id", idOf.get(e)!)
        .not("path", "in", `(${keep.map((p) => `"${p}"`).join(",")})`),
      "nettoyage des photos",
    );
  }
}

// ---------------------------------------------------------------------------
// 4. Rapport
// ---------------------------------------------------------------------------

async function writeReport(entries: Entry[], started: number) {
  const mo = (n: number) =>
    `${(n / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
  const byCatalogue = new Map<string, number>();
  for (const e of entries)
    byCatalogue.set(e.catalogueSlug, (byCatalogue.get(e.catalogueSlug) ?? 0) + 1);
  const photosTotal = entries.reduce((s, e) => s + e.photos.length, 0);
  const groupedWarnings = new Map<string, string[]>();
  for (const w of report.warnings) {
    const key = w.message.replace(/\d+/g, "N");
    groupedWarnings.set(key, [...(groupedWarnings.get(key) ?? []), w.dir]);
  }

  const lines = [
    "# Rapport d'import des catalogues",
    "",
    `Généré le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}${dryRun ? " — **simulation (--dry-run)**, rien n'a été écrit" : ""}${only ? ` — dossier « ${only} » seulement` : ""}.`,
    `Durée : ${Math.round((Date.now() - started) / 1000)} s.`,
    "",
    "## Synthèse",
    "",
    "| | Nombre |",
    "|---|---:|",
    `| Œuvres lues | ${entries.length} |`,
    `| Œuvres créées | ${report.created} |`,
    `| Œuvres mises à jour | ${report.updated} |`,
    `| Dossiers ignorés | ${report.ignored.length} |`,
    `| Artistes ${dryRun ? "distincts" : "créés"} | ${report.artistsCreated.length} |`,
    `| Photos trouvées | ${photosTotal} |`,
    `| Photos envoyées | ${report.photosUploaded} |`,
    `| Photos déjà à jour (non renvoyées) | ${report.photosSkipped} |`,
    `| Poids des photos : origine → envoyé | ${mo(report.bytesIn)} → ${mo(report.bytesOut)} |`,
    `| Erreurs | ${report.errors.length} |`,
    "",
    "### Par catalogue",
    "",
    "| Catalogue | Œuvres |",
    "|---|---:|",
    ...[...byCatalogue].map(([k, v]) => `| \`${k}\` | ${v} |`),
    "",
  ];

  if (report.errors.length) {
    lines.push("## Erreurs", "", ...report.errors.map((e) => `- \`${e.dir}\` : ${e.message}`), "");
  }
  if (report.ignored.length) {
    lines.push(
      "## Dossiers ignorés",
      "",
      ...report.ignored.map((e) => `- \`${e.dir}\` : ${e.reason}`),
      "",
    );
  }
  if (report.duplicates.length) {
    lines.push(
      "## Œuvres présentes dans plusieurs dossiers",
      "",
      "Importées une seule fois (même URL d'origine), rattachées à chaque catalogue concerné.",
      "",
      ...report.duplicates.map((d) => `- ${d.dirs.map((x) => `\`${x}\``).join(" et ")}`),
      "",
    );
  }
  lines.push(
    "## Champs manquants",
    "",
    report.missing.length
      ? "Œuvres sans dimensions, format, technique ou photo : à compléter dans l'admin."
      : "Toutes les œuvres ont dimensions, format, technique et au moins une photo.",
    "",
    ...report.missing.map((m) => `- \`${m.dir}\` : ${m.fields.join(", ")}`),
    "",
  );
  if (groupedWarnings.size) {
    lines.push("## Points à vérifier", "");
    for (const [message, dirs] of groupedWarnings) {
      lines.push(
        `### ${message.replace(/N/g, "…")} (${dirs.length})`,
        "",
        ...dirs.map((d) => `- \`${d}\``),
        "",
      );
    }
  }
  if (report.artistsCreated.length) {
    lines.push(
      `## Artistes ${dryRun ? "trouvés" : "créés"}`,
      "",
      report.artistsCreated.join(" · "),
      "",
    );
  }
  await fs.writeFile(REPORT, lines.join("\n"), "utf8");
}

main().catch((err: unknown) => {
  console.error("\nErreur :", err instanceof Error ? err.message : err);
  process.exit(1);
});
