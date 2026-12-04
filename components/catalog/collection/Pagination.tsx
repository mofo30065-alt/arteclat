import Link from "next/link";
import { IconChevronLeft, IconChevronRight } from "@/components/ui/icons";
import { pageNumbers, serializeQuery, type CollectionQuery } from "@/lib/catalog/filters";

const cell =
  "grid size-10 place-items-center rounded-full text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text";

/** Pagination numérotée « 1 2 3 … 26 » avec flèches (9.2). 48 œuvres par page. */
export function Pagination({
  pathname,
  query,
  pageCount,
}: {
  pathname: string;
  query: CollectionQuery;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;
  const page = query.page;
  const href = (p: number) => `${pathname}${serializeQuery({ ...query, page: p })}`;

  return (
    <nav aria-label="Pagination" className="mt-16 flex justify-center">
      <ul className="flex flex-wrap items-center justify-center gap-1">
        <li>
          {page > 1 ? (
            <Link
              href={href(page - 1)}
              aria-label="Page précédente"
              className={`${cell} hover:bg-bg-alt`}
            >
              <IconChevronLeft size={18} />
            </Link>
          ) : (
            <span aria-hidden="true" className={`${cell} text-text-muted/40`}>
              <IconChevronLeft size={18} />
            </span>
          )}
        </li>
        {pageNumbers(page, pageCount).map((p, i) =>
          p === null ? (
            <li
              key={`e${i}`}
              aria-hidden="true"
              className="grid w-6 place-items-center text-text-muted"
            >
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={href(p)}
                aria-label={`Page ${p}`}
                aria-current={p === page ? "page" : undefined}
                className={`${cell} ${p === page ? "bg-text text-bg-alt" : "hover:bg-bg-alt"}`}
              >
                {p}
              </Link>
            </li>
          ),
        )}
        <li>
          {page < pageCount ? (
            <Link
              href={href(page + 1)}
              aria-label="Page suivante"
              className={`${cell} hover:bg-bg-alt`}
            >
              <IconChevronRight size={18} />
            </Link>
          ) : (
            <span aria-hidden="true" className={`${cell} text-text-muted/40`}>
              <IconChevronRight size={18} />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
