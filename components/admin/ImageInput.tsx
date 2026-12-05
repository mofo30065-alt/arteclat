"use client";

import { useId, useState } from "react";
import { uploadImage } from "@/lib/admin/upload";
import { storageUrl } from "@/lib/storage";

/**
 * Image du bucket `site` (photo d'artiste, visuel de collection, visuels de l'accueil et des
 * menus) : aperçu, envoi d'un nouveau fichier ou saisie du chemin. La valeur enregistrée est le
 * chemin « site/… » (champ caché `name`).
 */
export function ImageInput({
  label,
  name,
  defaultValue,
  folder,
  hint,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  folder: string;
  hint?: string;
}) {
  const id = useId();
  const [path, setPath] = useState(defaultValue ?? "");
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  let preview: string | null = null;
  try {
    preview = path ? storageUrl(path) : null;
  } catch {
    preview = null;
  }

  return (
    <div className="flex flex-col gap-1">
      <span id={`${id}-label`} className="text-[13px] font-semibold">
        {label}
      </span>
      <div className="flex flex-wrap items-start gap-4">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- aperçu admin, pas d'optimisation utile
          <img
            src={preview}
            alt=""
            className="h-24 w-24 rounded-[4px] border border-border object-cover"
          />
        ) : (
          <div className="flex h-24 w-24 items-center justify-center rounded-[4px] border border-dashed border-border text-[12px] text-text-muted">
            Aucune
          </div>
        )}
        <div className="flex min-w-[240px] flex-1 flex-col gap-2">
          <label className="text-[13px]">
            <span className="sr-only">Envoyer un fichier pour : {label}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setBusy(true);
                setStatus({ error: false, text: "Envoi en cours…" });
                try {
                  const up = await uploadImage(file, "site", folder);
                  setPath(up.path);
                  setStatus({ error: false, text: "Image envoyée. Pensez à enregistrer." });
                } catch (err) {
                  setStatus({ error: true, text: (err as Error).message });
                } finally {
                  setBusy(false);
                  e.target.value = "";
                }
              }}
              className="text-[13px] file:mr-3 file:rounded-[6px] file:border file:border-text file:bg-white file:px-3 file:py-1.5 file:text-[12px] file:font-semibold"
            />
          </label>
          <input
            aria-labelledby={`${id}-label`}
            aria-describedby={hint ? `${id}-hint` : undefined}
            value={path}
            onChange={(e) => setPath(e.target.value.trim())}
            placeholder="site/dossier/image.jpg"
            className="h-9 rounded-[6px] border border-border bg-white px-3 font-mono text-[12px]"
          />
          {path && (
            <button
              type="button"
              onClick={() => setPath("")}
              className="self-start text-[12px] underline underline-offset-4"
            >
              Retirer l&apos;image
            </button>
          )}
          <p
            role="status"
            className={`text-[12px] ${status?.error ? "text-error" : "text-text-muted"}`}
          >
            {status?.text}
          </p>
          {hint && (
            <span id={`${id}-hint`} className="text-[12px] text-text-muted">
              {hint}
            </span>
          )}
        </div>
      </div>
      <input type="hidden" name={name} value={path} />
    </div>
  );
}
