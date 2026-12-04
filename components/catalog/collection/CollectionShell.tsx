"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import { IconGrid } from "@/components/ui/icons";
import {
  SORTS,
  activeFilterCount,
  serializeQuery,
  unpackRows,
  type CollectionQuery,
  type Filters,
  type PackedRows,
  type Sort,
} from "@/lib/catalog/filters";
import { FilterDrawer, type FacetOption } from "./FilterDrawer";

type CollectionShellProps = {
  query: CollectionQuery;
  total: number;
  packed: PackedRows;
  artists: FacetOption[];
  styles: FacetOption[];
  bounds: { min: number; max: number };
  children: ReactNode;
};

const nf = new Intl.NumberFormat("fr-FR");

// Densité de grille (9.2) : préférence du visiteur, gardée dans son navigateur.
type Density = { mobile: 1 | 2; desktop: 2 | 3 | 4 };
const DEFAULT_DENSITY: Density = { mobile: 2, desktop: 4 };
const DENSITY_KEY = "ae:densite";
const densityListeners = new Set<() => void>();
let densityCache: { raw: string | null; value: Density } = { raw: null, value: DEFAULT_DENSITY };

function readDensity(): Density {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(DENSITY_KEY);
  } catch {
    return densityCache.value;
  }
  if (raw === densityCache.raw) return densityCache.value;
  let value = DEFAULT_DENSITY;
  try {
    const p = raw ? (JSON.parse(raw) as Partial<Density>) : {};
    value = {
      mobile: p.mobile === 1 ? 1 : 2,
      desktop: p.desktop === 2 || p.desktop === 3 ? p.desktop : 4,
    };
  } catch {
    // valeur illisible : densité par défaut
  }
  densityCache = { raw, value };
  return value;
}

function writeDensity(value: Density) {
  try {
    window.localStorage.setItem(DENSITY_KEY, JSON.stringify(value));
  } catch {
    densityCache = { raw: densityCache.raw, value };
  }
  densityListeners.forEach((l) => l());
}

function useDensity() {
  return useSyncExternalStore(
    (l) => {
      densityListeners.add(l);
      return () => densityListeners.delete(l);
    },
    readDensity,
    () => DEFAULT_DENSITY,
  );
}

/**
 * Barre d'outils collante d'une collection (9.2) et tiroir des filtres (9.3).
 * Filtres, tri et page vivent dans l'URL : chaque changement est une navigation (partageable,
 * bouton Précédent du navigateur). La grille, rendue côté serveur, est passée en `children`.
 */
export function CollectionShell({
  query,
  total,
  packed,
  artists,
  styles,
  bounds,
  children,
}: CollectionShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const density = useDensity();
  const rows = useMemo(() => unpackRows(packed), [packed]);
  const topRef = useRef<HTMLDivElement>(null);
  const active = activeFilterCount(query.filters);

  const navigate = (next: CollectionQuery) => {
    startTransition(() => {
      router.push(`${pathname}${serializeQuery(next)}`, { scroll: false });
    });
    // Ramène le haut de la grille à l'écran si l'on a défilé plus bas.
    const top = topRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) topRef.current?.scrollIntoView({ block: "start" });
  };

  const applyFilters = (filters: Filters) => {
    setFiltersOpen(false);
    navigate({ ...query, filters, page: 1 });
  };

  const densityButton = (target: "mobile" | "desktop", cols: 1 | 2 | 3 | 4, extra = "") => {
    const current = density[target] === cols;
    return (
      <button
        key={`${target}-${cols}`}
        type="button"
        aria-pressed={current}
        aria-label={`Afficher ${cols} œuvre${cols > 1 ? "s" : ""} par ligne`}
        onClick={() => writeDensity({ ...density, [target]: cols } as Density)}
        className={`grid size-9 place-items-center rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-text ${
          current ? "text-text" : "text-text-muted/60 hover:text-text"
        } ${extra}`}
      >
        <IconGrid cols={cols} size={18} />
      </button>
    );
  };

  return (
    <>
      <div ref={topRef} className="collection-toolbar-anchor" />
      <div className="collection-toolbar sticky z-30 border-y border-border bg-bg">
        <div className="mx-auto flex h-12 max-w-[1600px] items-stretch text-[12px] uppercase tracking-[0.1em]">
          <div
            role="group"
            aria-label="Densité de la grille"
            className="flex items-center gap-0.5 border-r border-border px-2 sm:px-4"
          >
            {densityButton("mobile", 1, "md:hidden")}
            {densityButton("mobile", 2, "md:hidden")}
            {densityButton("desktop", 2, "hidden md:grid")}
            {densityButton("desktop", 3, "hidden md:grid")}
            {densityButton("desktop", 4, "hidden lg:grid")}
          </div>

          <p
            role="status"
            className="flex flex-1 items-center justify-center px-2 text-center text-text-muted"
          >
            {nf.format(total)} œuvre{total > 1 ? "s" : ""}
          </p>

          <label className="relative flex items-center border-l border-border pl-3 sm:pl-6">
            <span className="sr-only lg:not-sr-only lg:mr-1 lg:whitespace-nowrap">Trier par :</span>
            <select
              value={query.sort}
              onChange={(e) => navigate({ ...query, sort: e.target.value as Sort, page: 1 })}
              className="h-full cursor-pointer appearance-none bg-transparent pr-8 text-[12px] uppercase tracking-[0.1em] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text sm:pr-10"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              className="pointer-events-none absolute right-3 sm:right-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </label>

          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setFiltersOpen(true)}
            className="flex items-center gap-2 border-l border-border px-4 uppercase hover:bg-bg-alt focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text sm:px-8"
          >
            Filtrer
            {active > 0 && (
              <span className="grid size-5 place-items-center rounded-full bg-text text-[11px] text-bg-alt">
                {active}
                <span className="sr-only">
                  {" "}
                  filtre{active > 1 ? "s" : ""} actif{active > 1 ? "s" : ""}
                </span>
              </span>
            )}
          </button>
        </div>
      </div>

      <div
        data-cols-m={density.mobile}
        data-cols-d={density.desktop}
        aria-busy={pending}
        className={`collection-results transition-opacity duration-200 ${pending ? "opacity-50" : ""}`}
      >
        {children}
      </div>

      <FilterDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        initial={query.filters}
        rows={rows}
        artists={artists}
        styles={styles}
        bounds={bounds}
        onApply={applyFilters}
      />
    </>
  );
}
