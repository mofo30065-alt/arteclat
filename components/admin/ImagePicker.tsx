"use client";

import { useState } from "react";
import { uploadImage } from "@/lib/admin/upload";
import { storageUrl } from "@/lib/storage";

/** Image du bucket `site`, contrôlée : aperçu, envoi d'un fichier ou chemin saisi. */
export function ImagePicker({
  label,
  value,
  onChange,
  folder,
}: {
  label: string;
  value: string;
  onChange: (path: string) => void;
  folder: string;
}) {
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  let preview: string | null = null;
  try {
    preview = value ? storageUrl(value) : null;
  } catch {
    preview = null;
  }
  return (
    <div className="flex flex-wrap items-start gap-3">
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- aperçu admin
        <img
          src={preview}
          alt=""
          className="h-16 w-16 rounded-[4px] border border-border object-cover"
        />
      ) : (
        <div className="flex h-16 w-16 items-center justify-center rounded-[4px] border border-dashed border-border text-[11px] text-text-muted">
          Aucune
        </div>
      )}
      <div className="flex min-w-[200px] flex-1 flex-col gap-1">
        <label className="flex flex-col gap-1 text-[12px] font-semibold">
          {label}
          <input
            value={value}
            onChange={(e) => onChange(e.target.value.trim())}
            placeholder="site/dossier/image.jpg"
            className="h-9 rounded-[6px] border border-border bg-white px-2 font-mono text-[12px] font-normal"
          />
        </label>
        <label className="text-[12px]">
          <span className="sr-only">Envoyer un fichier pour : {label}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setBusy(true);
              setStatus({ error: false, text: "Envoi…" });
              try {
                const up = await uploadImage(file, "site", folder);
                onChange(up.path);
                setStatus({ error: false, text: "Envoyée. Pensez à enregistrer." });
              } catch (err) {
                setStatus({ error: true, text: (err as Error).message });
              } finally {
                setBusy(false);
                e.target.value = "";
              }
            }}
            className="text-[12px] file:mr-2 file:rounded-[6px] file:border file:border-text file:bg-white file:px-2 file:py-1 file:text-[11px] file:font-semibold"
          />
        </label>
        <p
          role="status"
          className={`text-[11px] ${status?.error ? "text-error" : "text-text-muted"}`}
        >
          {status?.text}
        </p>
      </div>
    </div>
  );
}
