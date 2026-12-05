"use client";

import { useState, useTransition } from "react";
import { saveArtworkPhotos, type PhotoInput } from "@/app/bif/(gestion)/oeuvres/actions";
import { uploadImage } from "@/lib/admin/upload";
import { artworkImageUrl } from "@/lib/storage";
import { primaryButton } from "./AdminForm";

type Photo = PhotoInput & { k: string };

/**
 * Galerie d'une œuvre (16.2) : glisser-déposer ou choix de fichiers, ordre (glisser ou boutons
 * Monter / Descendre au clavier), texte alternatif, photo de mise en situation, retrait.
 * La 1re photo est la vignette du catalogue.
 */
export function ArtworkPhotos({
  artworkId,
  slug,
  title,
  initial,
}: {
  artworkId: string;
  slug: string;
  title: string;
  initial: PhotoInput[];
}) {
  const [photos, setPhotos] = useState<Photo[]>(initial.map((p) => ({ ...p, k: p.id ?? p.path })));
  const [dirty, setDirty] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState(0);
  const [pending, start] = useTransition();

  const change = (list: Photo[]) => {
    setPhotos(list);
    setDirty(true);
  };
  const moveTo = (from: number, to: number) => {
    if (to < 0 || to >= photos.length || from === to) return;
    const list = [...photos];
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item!);
    change(list);
  };

  async function addFiles(files: FileList | File[]) {
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    setUploading((n) => n + list.length);
    setStatus({ ok: true, text: `Envoi de ${list.length} photo${list.length > 1 ? "s" : ""}…` });
    const added: Photo[] = [];
    for (const file of list) {
      try {
        const up = await uploadImage(file, "artworks", slug);
        added.push({
          path: up.path,
          width: up.width,
          height: up.height,
          alt: title,
          is_in_situ: false,
          k: up.path,
        });
      } catch (e) {
        setStatus({ ok: false, text: `${file.name} : ${(e as Error).message}` });
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (added.length) {
      setPhotos((p) => [...p, ...added]);
      setDirty(true);
      setStatus({
        ok: true,
        text: `${added.length} photo${added.length > 1 ? "s" : ""} ajoutée${added.length > 1 ? "s" : ""}. Enregistrez la galerie.`,
      });
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setOver(true);
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setOver(false);
          void addFiles(e.dataTransfer.files);
        }}
        className={`rounded-[6px] border-2 border-dashed p-5 text-center text-[13px] ${
          over ? "border-text bg-bg" : "border-border"
        }`}
      >
        <p className="mb-2">Déposez vos photos ici, ou</p>
        <label className="inline-block cursor-pointer rounded-[6px] border border-text bg-white px-3 py-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] focus-within:outline-2 focus-within:outline-text">
          Choisir des fichiers
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) void addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <p className="mt-2 text-[12px] text-text-muted">
          JPEG, PNG ou WebP. Réduites automatiquement à 2 400 px de côté.
        </p>
      </div>

      {photos.length === 0 ? (
        <p className="text-[13px] text-text-muted">
          Aucune photo : l&apos;œuvre n&apos;apparaît pas en vignette.
        </p>
      ) : (
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((p, i) => (
            <li
              key={p.k}
              draggable
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => drag !== null && e.preventDefault()}
              onDrop={(e) => {
                if (drag === null) return;
                e.preventDefault();
                moveTo(drag, i);
                setDrag(null);
              }}
              onDragEnd={() => setDrag(null)}
              className={`space-y-2 rounded-[6px] border bg-white p-3 ${
                drag === i ? "border-text opacity-60" : "border-border"
              }`}
            >
              <div className="flex items-start gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- aperçu admin */}
                <img
                  src={artworkImageUrl(p.path)}
                  alt=""
                  className="h-24 w-24 shrink-0 cursor-grab rounded-[4px] bg-bg object-contain"
                />
                <div className="text-[12px] text-text-muted">
                  <p className="font-semibold text-text">
                    {i === 0 ? "Photo principale" : `Photo ${i + 1}`}
                  </p>
                  {p.width && p.height ? (
                    <p>
                      {p.width} × {p.height} px
                    </p>
                  ) : null}
                </div>
              </div>
              <label className="flex flex-col gap-1 text-[12px] font-semibold">
                Texte alternatif
                <input
                  value={p.alt}
                  onChange={(e) =>
                    change(photos.map((x) => (x.k === p.k ? { ...x, alt: e.target.value } : x)))
                  }
                  className="h-9 rounded-[6px] border border-border px-2 text-[13px] font-normal"
                />
              </label>
              <label className="flex items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  checked={p.is_in_situ}
                  onChange={(e) =>
                    change(
                      photos.map((x) => (x.k === p.k ? { ...x, is_in_situ: e.target.checked } : x)),
                    )
                  }
                  className="h-4 w-4 accent-text"
                />
                Mise en situation
              </label>
              <div className="flex flex-wrap gap-3 text-[12px]">
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => moveTo(i, i - 1)}
                  aria-label={`Monter la photo ${i + 1}`}
                  className="underline underline-offset-4 disabled:opacity-40"
                >
                  Monter
                </button>
                <button
                  type="button"
                  disabled={i === photos.length - 1}
                  onClick={() => moveTo(i, i + 1)}
                  aria-label={`Descendre la photo ${i + 1}`}
                  className="underline underline-offset-4 disabled:opacity-40"
                >
                  Descendre
                </button>
                <button
                  type="button"
                  onClick={() => change(photos.filter((x) => x.k !== p.k))}
                  aria-label={`Retirer la photo ${i + 1}`}
                  className="underline underline-offset-4"
                >
                  Retirer
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={pending || uploading > 0 || !dirty}
          className={primaryButton}
          onClick={() =>
            start(async () => {
              const r = await saveArtworkPhotos(
                artworkId,
                photos.map((p): PhotoInput => ({
                  id: p.id,
                  path: p.path,
                  width: p.width,
                  height: p.height,
                  alt: p.alt,
                  is_in_situ: p.is_in_situ,
                })),
              );
              setStatus({ ok: !!r.ok, text: r.message ?? "" });
              if (r.ok) setDirty(false);
            })
          }
        >
          {pending ? "Enregistrement…" : "Enregistrer la galerie"}
        </button>
        <p
          role="status"
          className={`text-[13px] ${status?.ok === false ? "text-error" : "text-text-muted"}`}
        >
          {status?.text}
          {dirty && !pending && !status?.text ? "Modifications non enregistrées." : ""}
        </p>
      </div>
    </div>
  );
}
