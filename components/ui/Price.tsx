import { formatPrice } from "@/lib/money";

/** Prix au format français, avec prix barré éventuel (spec 9.4). */
export function Price({
  cents,
  compareAtCents,
}: {
  cents: number;
  compareAtCents?: number | null;
}) {
  if (compareAtCents && compareAtCents > cents) {
    return (
      <span className="inline-flex items-baseline gap-2">
        <s className="text-text-muted" aria-label={`Prix initial : ${formatPrice(compareAtCents)}`}>
          {formatPrice(compareAtCents)}
        </s>
        <span>{formatPrice(cents)}</span>
      </span>
    );
  }
  return <span>{formatPrice(cents)}</span>;
}
