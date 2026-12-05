"use client";

import { useState } from "react";
import type { FieldSpec, ObjectSpec } from "@/lib/admin/content-schemas";
import { ImagePicker } from "./ImagePicker";

type Obj = Record<string, unknown>;

const input =
  "rounded-[6px] border border-border bg-white px-2 text-[13px] font-normal focus-visible:border-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text";
const linkBtn = "text-[12px] underline underline-offset-4 disabled:opacity-40";

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function move<T>(list: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

function emptyOf(spec: ObjectSpec): Obj {
  const o: Obj = {};
  for (const f of spec.fields) {
    if (f.type === "list" || f.type === "strings") o[f.key] = [];
    else if (f.type === "bool") o[f.key] = true;
  }
  return o;
}

/**
 * Éditeur du contenu JSON d'une section d'accueil ou d'un menu, guidé par un schéma : champs
 * texte, nombres, liens, images, listes répétables (ajout, ordre, retrait). Les clés inconnues du
 * JSON sont conservées telles quelles. Le résultat part dans le champ caché `name`.
 */
export function StructuredEditor({
  name,
  spec,
  defaultValue,
  folder,
  idPrefix,
}: {
  name: string;
  spec: ObjectSpec;
  defaultValue: unknown;
  folder: string;
  /** Préfixe des identifiants de champ : unique par éditeur sur la page. */
  idPrefix?: string;
}) {
  const [value, setValue] = useState<Obj>(isObj(defaultValue) ? defaultValue : {});
  return (
    <div className="space-y-4">
      <ObjectFields
        spec={spec}
        value={value}
        onChange={setValue}
        folder={folder}
        path={idPrefix ?? name}
      />
      <input type="hidden" name={name} value={JSON.stringify(value)} />
    </div>
  );
}

function ObjectFields({
  spec,
  value,
  onChange,
  folder,
  path,
}: {
  spec: ObjectSpec;
  value: Obj;
  onChange: (v: Obj) => void;
  folder: string;
  path: string;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {spec.fields.map((f) => (
        <Field
          key={f.key}
          spec={f}
          value={value[f.key]}
          onChange={(v) => onChange({ ...value, [f.key]: v })}
          folder={folder}
          path={`${path}-${f.key}`}
        />
      ))}
    </div>
  );
}

function Field({
  spec,
  value,
  onChange,
  folder,
  path,
}: {
  spec: FieldSpec;
  value: unknown;
  onChange: (v: unknown) => void;
  folder: string;
  path: string;
}) {
  const id = path.replace(/\W+/g, "-");
  const str = typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
  const hint = spec.hint ? (
    <span id={`${id}-hint`} className="text-[11px] font-normal text-text-muted">
      {spec.hint}
    </span>
  ) : null;
  const describedBy = spec.hint ? `${id}-hint` : undefined;

  switch (spec.type) {
    case "text":
    case "link":
      return (
        <label htmlFor={id} className="flex flex-col gap-1 text-[12px] font-semibold">
          {spec.label}
          <input
            id={id}
            value={str}
            onChange={(e) => onChange(e.target.value || undefined)}
            placeholder={spec.type === "link" ? "/collections/… ou https://…" : undefined}
            aria-describedby={describedBy}
            className={`h-9 ${input}`}
          />
          {hint}
        </label>
      );
    case "textarea":
      return (
        <label htmlFor={id} className="flex flex-col gap-1 text-[12px] font-semibold md:col-span-2">
          {spec.label}
          <textarea
            id={id}
            value={str}
            rows={3}
            onChange={(e) => onChange(e.target.value || undefined)}
            aria-describedby={describedBy}
            className={`py-1.5 ${input}`}
          />
          {hint}
        </label>
      );
    case "number":
      return (
        <label htmlFor={id} className="flex flex-col gap-1 text-[12px] font-semibold">
          {spec.label}
          <input
            id={id}
            inputMode="numeric"
            value={str}
            onChange={(e) => {
              const n = Number(e.target.value);
              onChange(e.target.value === "" ? undefined : Number.isFinite(n) ? n : e.target.value);
            }}
            aria-describedby={describedBy}
            className={`h-9 ${input}`}
          />
          {hint}
        </label>
      );
    case "bool":
      return (
        <label className="flex items-center gap-2 self-end text-[13px]">
          <input
            type="checkbox"
            checked={value !== false}
            onChange={(e) => onChange(e.target.checked)}
            className="h-4 w-4 accent-text"
          />
          {spec.label}
        </label>
      );
    case "image":
      return (
        <div className="md:col-span-2">
          <ImagePicker
            label={spec.label}
            value={str}
            onChange={(v) => onChange(v || undefined)}
            folder={folder}
          />
        </div>
      );
    case "strings": {
      const list = Array.isArray(value) ? value.map((v) => String(v ?? "")) : [];
      return (
        <fieldset className="space-y-2 md:col-span-2">
          <legend className="text-[12px] font-semibold">{spec.label}</legend>
          {list.map((s, i) => (
            <div key={i} className="flex items-start gap-2">
              <textarea
                aria-label={`${spec.label} ${i + 1}`}
                value={s}
                rows={2}
                onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))}
                className={`flex-1 py-1.5 ${input}`}
              />
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  className={linkBtn}
                  disabled={i === 0}
                  onClick={() => onChange(move(list, i, -1))}
                >
                  Monter
                </button>
                <button
                  type="button"
                  className={linkBtn}
                  onClick={() => onChange(list.filter((_, j) => j !== i))}
                >
                  Retirer
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="text-[12px] font-semibold underline underline-offset-4"
            onClick={() => onChange([...list, ""])}
          >
            + {spec.addLabel ?? "Ajouter"}
          </button>
        </fieldset>
      );
    }
    case "list": {
      const list = Array.isArray(value) ? value.filter(isObj) : [];
      return (
        <fieldset className="space-y-3 md:col-span-2">
          <legend className="text-[12px] font-semibold uppercase tracking-[0.06em]">
            {spec.label} ({list.length})
          </legend>
          {list.map((item, i) => (
            <div key={i} className="space-y-2 rounded-[6px] border border-border bg-bg/40 p-3">
              <p className="text-[12px] font-semibold">
                {spec.itemLabel ?? "Élément"} {i + 1}
              </p>
              <ObjectFields
                spec={spec.item}
                value={item}
                onChange={(v) => onChange(list.map((x, j) => (j === i ? v : x)))}
                folder={folder}
                path={`${path}-${i}`}
              />
              <div className="flex gap-4">
                <button
                  type="button"
                  className={linkBtn}
                  disabled={i === 0}
                  onClick={() => onChange(move(list, i, -1))}
                >
                  Monter
                </button>
                <button
                  type="button"
                  className={linkBtn}
                  disabled={i === list.length - 1}
                  onClick={() => onChange(move(list, i, 1))}
                >
                  Descendre
                </button>
                <button
                  type="button"
                  className={linkBtn}
                  onClick={() => {
                    if (window.confirm("Retirer cet élément ?"))
                      onChange(list.filter((_, j) => j !== i));
                  }}
                >
                  Retirer
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="text-[12px] font-semibold underline underline-offset-4"
            onClick={() => onChange([...list, emptyOf(spec.item)])}
          >
            + Ajouter {spec.itemLabel ? spec.itemLabel.toLowerCase() : "un élément"}
          </button>
        </fieldset>
      );
    }
  }
}
