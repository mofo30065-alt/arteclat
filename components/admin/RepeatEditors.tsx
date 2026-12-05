"use client";

import { useState } from "react";
import { centsToInput } from "@/lib/admin/form";

const small =
  "h-9 rounded-[6px] border border-border bg-white px-2 text-[13px] focus-visible:border-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text";
const linkBtn = "text-[12px] underline underline-offset-4 disabled:opacity-40";

/** Déplace l'élément i de d positions (−1 / +1). */
function move<T>(list: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

/** Accordéons personnalisés de la fiche œuvre (16.2) : titre + texte (HTML simple). */
export function AccordionsEditor({
  defaultValue,
}: {
  defaultValue: { title: string; html: string }[];
}) {
  const [items, setItems] = useState(defaultValue.map((a, k) => ({ ...a, k })));
  const [next, setNext] = useState(defaultValue.length);
  return (
    <div className="space-y-3">
      {items.length === 0 && (
        <p className="text-[13px] text-text-muted">
          Aucun accordéon personnalisé : la fiche affiche les accordéons standard (livraison,
          paiement, certificat).
        </p>
      )}
      {items.map((a, i) => (
        <div key={a.k} className="space-y-2 rounded-[6px] border border-border p-3">
          <label className="flex flex-col gap-1 text-[13px] font-semibold">
            Titre de l&apos;accordéon {i + 1}
            <input
              name="accordion_title"
              defaultValue={a.title}
              className={small}
              onChange={(e) =>
                setItems(items.map((x) => (x.k === a.k ? { ...x, title: e.target.value } : x)))
              }
            />
          </label>
          <label className="flex flex-col gap-1 text-[13px] font-semibold">
            Texte (HTML simple accepté)
            <textarea
              name="accordion_html"
              defaultValue={a.html}
              rows={3}
              className="rounded-[6px] border border-border bg-white p-2 text-[13px]"
              onChange={(e) =>
                setItems(items.map((x) => (x.k === a.k ? { ...x, html: e.target.value } : x)))
              }
            />
          </label>
          <div className="flex gap-4">
            <button
              type="button"
              className={linkBtn}
              disabled={i === 0}
              onClick={() => setItems(move(items, i, -1))}
            >
              Monter
            </button>
            <button
              type="button"
              className={linkBtn}
              disabled={i === items.length - 1}
              onClick={() => setItems(move(items, i, 1))}
            >
              Descendre
            </button>
            <button
              type="button"
              className={linkBtn}
              onClick={() => setItems(items.filter((x) => x.k !== a.k))}
            >
              Retirer
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="text-[13px] font-semibold underline underline-offset-4"
        onClick={() => {
          setItems([...items, { title: "", html: "", k: next }]);
          setNext(next + 1);
        }}
      >
        + Ajouter un accordéon
      </button>
    </div>
  );
}

export type VariantRow = {
  id: string | null;
  label: string;
  price_cents: number;
  width_cm: number | null;
  height_cm: number | null;
  finish: string | null;
  enabled: boolean;
};

/**
 * Formats de tirage (D14) : chaque format a son libellé et son prix ; le prix de l'œuvre devient
 * celui du plus petit format actif. Le stock reste celui de l'œuvre.
 */
export function VariantsEditor({ defaultValue }: { defaultValue: VariantRow[] }) {
  const [rows, setRows] = useState(defaultValue.map((v, k) => ({ ...v, k })));
  const [next, setNext] = useState(defaultValue.length);
  const update = (k: number, patch: Partial<VariantRow>) =>
    setRows(rows.map((r) => (r.k === k ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-3">
      {/* Marqueur : le formulaire gère les formats (même s'il n'y en a plus). */}
      <input type="hidden" name="variant_label" value="" />
      <input type="hidden" name="variant_id" value="" />
      <input type="hidden" name="variant_price" value="" />
      <input type="hidden" name="variant_width" value="" />
      <input type="hidden" name="variant_height" value="" />
      <input type="hidden" name="variant_finish" value="" />
      <input type="hidden" name="variant_enabled" value="false" />
      {rows.length === 0 && (
        <p className="text-[13px] text-text-muted">
          Aucun format : l&apos;œuvre est vendue à son prix unique.
        </p>
      )}
      {rows.map((r, i) => (
        <fieldset
          key={r.k}
          className="grid gap-2 rounded-[6px] border border-border p-3 sm:grid-cols-6"
        >
          <legend className="sr-only">Format {i + 1}</legend>
          <input type="hidden" name="variant_id" value={r.id ?? ""} />
          <input type="hidden" name="variant_enabled" value={r.enabled ? "true" : "false"} />
          <label className="flex flex-col gap-1 text-[12px] font-semibold sm:col-span-2">
            Libellé
            <input
              name="variant_label"
              value={r.label}
              onChange={(e) => update(r.k, { label: e.target.value })}
              placeholder="40 × 60 cm, tirage sur aluminium"
              className={small}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-semibold">
            Prix (€)
            <input
              name="variant_price"
              inputMode="decimal"
              defaultValue={centsToInput(r.price_cents)}
              className={small}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-semibold">
            Largeur (cm)
            <input
              name="variant_width"
              inputMode="decimal"
              defaultValue={r.width_cm ?? ""}
              className={small}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-semibold">
            Hauteur (cm)
            <input
              name="variant_height"
              inputMode="decimal"
              defaultValue={r.height_cm ?? ""}
              className={small}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-semibold">
            Finition
            <input name="variant_finish" defaultValue={r.finish ?? ""} className={small} />
          </label>
          <div className="flex flex-wrap items-center gap-4 sm:col-span-6">
            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={(e) => update(r.k, { enabled: e.target.checked })}
                className="h-4 w-4 accent-text"
              />
              Proposé à la vente
            </label>
            <button
              type="button"
              className={linkBtn}
              disabled={i === 0}
              onClick={() => setRows(move(rows, i, -1))}
            >
              Monter
            </button>
            <button
              type="button"
              className={linkBtn}
              disabled={i === rows.length - 1}
              onClick={() => setRows(move(rows, i, 1))}
            >
              Descendre
            </button>
            <button
              type="button"
              className={linkBtn}
              onClick={() => setRows(rows.filter((x) => x.k !== r.k))}
            >
              Retirer
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className="text-[13px] font-semibold underline underline-offset-4"
        onClick={() => {
          setRows([
            ...rows,
            {
              id: null,
              label: "",
              price_cents: 0,
              width_cm: null,
              height_cm: null,
              finish: null,
              enabled: true,
              k: next,
            },
          ]);
          setNext(next + 1);
        }}
      >
        + Ajouter un format
      </button>
    </div>
  );
}
