"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { IconChevronDown } from "@/components/ui/icons";
import {
  DEFAULT_FILTERS,
  FAMILIES,
  KINDS,
  ORIENTATIONS,
  SIZES,
  facetCounts,
  matches,
  type FacetRow,
  type Filters,
  type ListFacet,
} from "@/lib/catalog/filters";

export type FacetOption = { value: string; label: string };

type FilterDrawerProps = {
  open: boolean;
  onClose: () => void;
  initial: Filters;
  rows: FacetRow[];
  artists: FacetOption[];
  styles: FacetOption[];
  bounds: { min: number; max: number };
  onApply: (filters: Filters) => void;
};

const nf = new Intl.NumberFormat("fr-FR");

/**
 * Tiroir « FILTRES » (spec 9.3) : chaque facette est un accordéon ; les choix restent en
 * brouillon jusqu'à « Voir les N œuvres », dont le compteur est recalculé à chaque clic.
 * Une facette qui ne propose qu'une seule valeur dans la collection n'est pas affichée.
 */
export function FilterDrawer(props: FilterDrawerProps) {
  // Nouvelle « session » à chaque ouverture : le brouillon repart des filtres de l'URL.
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(props.open);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) setSession((s) => s + 1);
  }

  return (
    <Drawer open={props.open} onClose={props.onClose} side="right" label="Filtres">
      <FilterForm key={session} {...props} />
    </Drawer>
  );
}

function FilterForm({ initial, rows, artists, styles, bounds, onApply }: FilterDrawerProps) {
  const [draft, setDraft] = useState<Filters>(initial);
  const [artistQuery, setArtistQuery] = useState("");

  const count = useMemo(() => rows.filter((r) => matches(r, draft)).length, [rows, draft]);
  const counts = useMemo(() => facetCounts(rows, draft), [rows, draft]);

  const toggle = (facet: ListFacet, value: string) =>
    setDraft((d) => {
      const list = d[facet] as string[];
      return {
        ...d,
        [facet]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
      };
    });

  const options = (facet: ListFacet, all: readonly FacetOption[]) =>
    all
      .map((o) => ({ ...o, count: counts[facet].get(o.value) ?? 0 }))
      .filter((o) => o.count > 0 || (draft[facet] as string[]).includes(o.value));

  const sections: { facet: ListFacet; title: string; list: ReturnType<typeof options> }[] = [
    { facet: "family", title: "Familles d'œuvres", list: options("family", FAMILIES) },
    { facet: "size", title: "Tailles", list: options("size", SIZES) },
    { facet: "style", title: "Style", list: options("style", styles) },
    { facet: "orientation", title: "Orientation", list: options("orientation", ORIENTATIONS) },
    { facet: "kind", title: "Pièce unique / Édition limitée", list: options("kind", KINDS) },
  ];
  const artistOptions = options("artist", artists);
  const q = normalize(artistQuery);
  const shownArtists = q
    ? artistOptions.filter((a) => normalize(a.label).includes(q))
    : artistOptions;
  const showPrice = bounds.max > bounds.min;

  return (
    <form
      className="flex h-full flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
    >
      <div className="border-b border-border px-6 py-5">
        <h2 className="text-[16px] uppercase tracking-[0.08em]">Filtres</h2>
      </div>

      <div className="flex-1 overflow-y-auto px-6">
        <Section title="Disponibilité" defaultOpen>
          <label className="flex cursor-pointer items-center justify-between gap-4 py-1 text-[14px]">
            En stock uniquement
            <input
              type="checkbox"
              role="switch"
              checked={draft.inStock}
              onChange={(e) => setDraft((d) => ({ ...d, inStock: e.target.checked }))}
              className="switch"
            />
          </label>
          <p className="mt-1 text-[13px] text-text-muted">
            Désactivez pour voir aussi les œuvres déjà vendues.
          </p>
        </Section>

        {showPrice && (
          <Section title="Prix" defaultOpen={draft.priceMin !== null || draft.priceMax !== null}>
            <PriceRange
              bounds={bounds}
              min={draft.priceMin}
              max={draft.priceMax}
              onChange={(priceMin, priceMax) => setDraft((d) => ({ ...d, priceMin, priceMax }))}
            />
          </Section>
        )}

        {sections
          .filter((s) => s.list.length > 1 || (draft[s.facet] as string[]).length > 0)
          .map((s) => (
            <Section
              key={s.facet}
              title={s.title}
              defaultOpen={(draft[s.facet] as string[]).length > 0}
            >
              <CheckList
                facet={s.facet}
                list={s.list}
                selected={draft[s.facet] as string[]}
                onToggle={toggle}
              />
            </Section>
          ))}

        {(artistOptions.length > 1 || draft.artist.length > 0) && (
          <Section title="Artiste" defaultOpen={draft.artist.length > 0}>
            <label className="sr-only" htmlFor="filtre-artiste">
              Rechercher un artiste
            </label>
            <input
              id="filtre-artiste"
              type="search"
              value={artistQuery}
              onChange={(e) => setArtistQuery(e.target.value)}
              placeholder="Rechercher un artiste"
              autoComplete="off"
              className="mb-3 h-10 w-full rounded-[6px] border border-border bg-bg-alt px-3 text-[14px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-text"
            />
            <div className="max-h-64 overflow-y-auto pr-1">
              {shownArtists.length ? (
                <CheckList
                  facet="artist"
                  list={shownArtists}
                  selected={draft.artist}
                  onToggle={toggle}
                />
              ) : (
                <p className="text-[14px] text-text-muted">Aucun artiste trouvé.</p>
              )}
            </div>
          </Section>
        )}
      </div>

      <div className="flex gap-3 border-t border-border px-6 py-5">
        <Button
          variant="outline"
          className="px-5"
          onClick={() => {
            setDraft(DEFAULT_FILTERS);
            setArtistQuery("");
          }}
        >
          Effacer
        </Button>
        <Button type="submit" fullWidth className="px-4" disabled={count === 0}>
          <span aria-live="polite">
            {count === 0
              ? "Aucune œuvre"
              : `Voir ${count > 1 ? "les" : "l'"} ${nf.format(count)} œuvre${count > 1 ? "s" : ""}`}
          </span>
        </Button>
      </div>
    </form>
  );
}

function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function Section({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="border-b border-border">
      <h3>
        <button
          type="button"
          id={`${id}-b`}
          aria-expanded={open}
          aria-controls={`${id}-p`}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between py-4 text-left text-[12px] uppercase tracking-[0.1em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          {title}
          <IconChevronDown
            size={16}
            className={`transition-transform duration-250 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          />
        </button>
      </h3>
      <div
        id={`${id}-p`}
        role="region"
        aria-labelledby={`${id}-b`}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-250 ease-out motion-reduce:transition-none ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <div className="pb-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

function CheckList({
  facet,
  list,
  selected,
  onToggle,
}: {
  facet: ListFacet;
  list: (FacetOption & { count: number })[];
  selected: string[];
  onToggle: (facet: ListFacet, value: string) => void;
}) {
  return (
    <ul className="space-y-2">
      {list.map((o) => (
        <li key={o.value}>
          <label className="flex cursor-pointer items-center gap-3 text-[14px]">
            <input
              type="checkbox"
              checked={selected.includes(o.value)}
              onChange={() => onToggle(facet, o.value)}
              className="size-4 shrink-0 accent-text"
            />
            <span className="flex-1">{o.label}</span>
            <span className="text-[13px] text-text-muted">({nf.format(o.count)})</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** Curseur double + deux champs en euros. Une borne égale à l'extrême de la collection = pas de filtre. */
function PriceRange({
  bounds,
  min,
  max,
  onChange,
}: {
  bounds: { min: number; max: number };
  min: number | null;
  max: number | null;
  onChange: (min: number | null, max: number | null) => void;
}) {
  const step = bounds.max - bounds.min > 2000 ? 10 : 5;
  const lo = Math.max(bounds.min, Math.min(min ?? bounds.min, bounds.max));
  const hi = Math.min(bounds.max, Math.max(max ?? bounds.max, bounds.min));
  const pct = (v: number) => ((v - bounds.min) / (bounds.max - bounds.min)) * 100;
  const emit = (a: number, b: number) =>
    onChange(a <= bounds.min ? null : a, b >= bounds.max ? null : b);

  return (
    <div>
      <div className="price-range relative mx-2 h-6">
        <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-border" />
        <div
          className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-text"
          style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}
        />
        <input
          type="range"
          aria-label="Prix minimum"
          min={bounds.min}
          max={bounds.max}
          step={step}
          value={lo}
          onChange={(e) => emit(Math.min(Number(e.target.value), hi), hi)}
        />
        <input
          type="range"
          aria-label="Prix maximum"
          min={bounds.min}
          max={bounds.max}
          step={step}
          value={hi}
          onChange={(e) => emit(lo, Math.max(Number(e.target.value), lo))}
        />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <EuroField
          label="De"
          srLabel="prix minimum en euros"
          value={min}
          placeholder={bounds.min}
          onCommit={(v) => onChange(v, max)}
        />
        <span aria-hidden="true">–</span>
        <EuroField
          label="À"
          srLabel="prix maximum en euros"
          value={max}
          placeholder={bounds.max}
          onCommit={(v) => onChange(min, v)}
        />
      </div>
    </div>
  );
}

function EuroField({
  label,
  srLabel,
  value,
  placeholder,
  onCommit,
}: {
  label: string;
  srLabel: string;
  value: number | null;
  placeholder: number;
  onCommit: (v: number | null) => void;
}) {
  const id = useId();
  return (
    <div className="flex-1">
      <label htmlFor={id} className="mb-1 block text-[12px] text-text-muted">
        {label}
        <span className="sr-only"> ({srLabel})</span>
      </label>
      <div className="flex h-10 items-center rounded-[6px] border border-border bg-bg-alt pr-3 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-text">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          value={value ?? ""}
          placeholder={nf.format(placeholder)}
          onChange={(e) => {
            const raw = e.target.value;
            onCommit(raw === "" ? null : Math.max(0, Math.round(Number(raw))));
          }}
          className="h-full w-full min-w-0 bg-transparent px-3 text-[14px] outline-none"
        />
        <span className="text-[14px] text-text-muted">€</span>
      </div>
    </div>
  );
}
