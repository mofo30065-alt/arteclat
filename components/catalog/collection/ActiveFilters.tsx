import Link from "next/link";
import { IconClose } from "@/components/ui/icons";
import {
  DEFAULT_FILTERS,
  FAMILIES,
  KINDS,
  LIST_FACETS,
  ORIENTATIONS,
  SIZES,
  serializeQuery,
  type CollectionQuery,
  type ListFacet,
} from "@/lib/catalog/filters";
import { formatPrice } from "@/lib/money";

type Labels = { artists: Map<string, string>; styles: Map<string, string> };

/** Filtres actifs en pastilles au-dessus de la grille (9.3), chacune avec × pour la retirer. */
export function ActiveFilters({
  pathname,
  query,
  labels,
}: {
  pathname: string;
  query: CollectionQuery;
  labels: Labels;
}) {
  const f = query.filters;
  const href = (filters: typeof f) =>
    `${pathname}${serializeQuery({ ...query, filters, page: 1 })}`;
  const fixed: Record<ListFacet, Map<string, string>> = {
    family: new Map(FAMILIES.map((x) => [x.value, x.label])),
    size: new Map(SIZES.map((x) => [x.value, x.label])),
    orientation: new Map(ORIENTATIONS.map((x) => [x.value, x.label])),
    kind: new Map(KINDS.map((x) => [x.value, x.label])),
    artist: labels.artists,
    style: labels.styles,
  };

  const chips: { label: string; href: string }[] = [];
  if (!f.inStock)
    chips.push({ label: "Œuvres vendues incluses", href: href({ ...f, inStock: true }) });
  if (f.priceMin !== null || f.priceMax !== null) {
    const label =
      f.priceMin !== null && f.priceMax !== null
        ? `${formatPrice(f.priceMin * 100)} – ${formatPrice(f.priceMax * 100)}`
        : f.priceMin !== null
          ? `À partir de ${formatPrice(f.priceMin * 100)}`
          : `Jusqu'à ${formatPrice(f.priceMax! * 100)}`;
    chips.push({ label, href: href({ ...f, priceMin: null, priceMax: null }) });
  }
  for (const facet of LIST_FACETS) {
    for (const value of f[facet] as string[]) {
      chips.push({
        label: fixed[facet].get(value) ?? value,
        href: href({ ...f, [facet]: (f[facet] as string[]).filter((v) => v !== value) }),
      });
    }
  }
  if (!chips.length) return null;

  return (
    <div className="mx-auto max-w-[1600px] px-4 pt-6 sm:px-8 xl:px-12">
      <ul aria-label="Filtres actifs" className="flex flex-wrap items-center gap-2">
        {chips.map((c) => (
          <li key={c.href + c.label}>
            <Link
              href={c.href}
              scroll={false}
              aria-label={`Retirer le filtre ${c.label}`}
              className="inline-flex h-8 items-center gap-2 rounded-full border border-border bg-bg-alt pl-3 pr-2 text-[13px] hover:border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            >
              {c.label}
              <IconClose size={14} />
            </Link>
          </li>
        ))}
        {chips.length > 1 && (
          <li>
            <Link
              href={href(DEFAULT_FILTERS)}
              scroll={false}
              className="ml-1 text-[13px] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            >
              Tout effacer
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}
