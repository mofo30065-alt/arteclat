"use client";

import { useEffect, useId, useRef, useState } from "react";

export type AddressSuggestion = {
  label: string;
  line1: string;
  postalCode: string;
  city: string;
};

/**
 * Service d'adresses de l'État (Base adresse nationale, servie par la Géoplateforme de l'IGN :
 * l'ancienne `api-adresse.data.gouv.fr` y redirige). Gratuit, sans clé, CORS ouvert (D55).
 */
const ENDPOINT = "https://data.geopf.fr/geocodage/search";

type Feature = {
  properties: { label?: string; name?: string; postcode?: string; city?: string };
};

async function search(q: string, signal: AbortSignal): Promise<AddressSuggestion[]> {
  const url = `${ENDPOINT}?${new URLSearchParams({ q, limit: "5", autocomplete: "1", index: "address" })}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const json = (await res.json()) as { features?: Feature[] };
  return (json.features ?? []).flatMap(({ properties: p }) =>
    p.label && p.name && p.postcode && p.city
      ? [{ label: p.label, line1: p.name, postalCode: p.postcode, city: p.city }]
      : [],
  );
}

/**
 * Champ « Adresse » avec suggestions pour la France (spec 12.4), selon le motif ARIA
 * « combobox » : flèches pour parcourir, Entrée pour choisir, Échap pour fermer. Les
 * suggestions sont une aide : l'adresse peut toujours être saisie librement.
 */
export function AddressAutocomplete({
  id,
  label,
  value,
  onChange,
  onSelect,
  enabled,
  error,
  autoComplete,
  placeholder,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onSelect: (s: AddressSuggestion) => void;
  enabled: boolean;
  error?: string;
  autoComplete: string;
  placeholder?: string;
  hint?: string;
}) {
  const listId = useId();
  const [items, setItems] = useState<AddressSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = useRef(false);

  useEffect(() => {
    if (!enabled || !typed.current || value.trim().length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      search(value.trim(), ctrl.signal).then(
        (list) => {
          setItems(list);
          setActive(-1);
          setOpen(list.length > 0);
        },
        () => undefined,
      );
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value, enabled]);

  const shown = enabled && open && items.length > 0;

  function choose(s: AddressSuggestion) {
    typed.current = false;
    setOpen(false);
    setItems([]);
    onSelect(s);
  }

  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        role={enabled ? "combobox" : undefined}
        aria-autocomplete={enabled ? "list" : undefined}
        aria-expanded={enabled ? shown : undefined}
        aria-controls={enabled ? listId : undefined}
        aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          typed.current = true;
          onChange(e.target.value);
          if (e.target.value.trim().length < 3) setOpen(false);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!shown) {
            if (e.key === "ArrowDown" && items.length) setOpen(true);
            return;
          }
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % items.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            choose(items[active]!);
          } else if (e.key === "Escape") {
            e.preventDefault();
            setOpen(false);
          }
        }}
        className={`h-12 rounded-[6px] border bg-bg-alt px-4 text-[15px] outline-none transition-colors focus-visible:border-text focus-visible:ring-1 focus-visible:ring-text ${
          error ? "border-error" : "border-border"
        }`}
      />
      {enabled && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Adresses suggérées"
          hidden={!shown}
          className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-[6px] border border-border bg-bg-alt shadow-lg"
        >
          {items.map((s, i) => (
            <li
              key={s.label}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s)}
              className={`cursor-pointer px-4 py-2.5 text-[14px] ${i === active ? "bg-bg" : "hover:bg-bg"}`}
            >
              {s.label}
            </li>
          ))}
        </ul>
      )}
      {hint && (
        <p id={hintId} className="text-[13px] text-text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-[13px] text-error">
          {error}
        </p>
      )}
    </div>
  );
}
