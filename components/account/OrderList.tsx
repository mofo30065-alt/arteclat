import Image from "next/image";
import Link from "next/link";
import { Countdown } from "@/components/account/Countdown";
import { STATUS_LABELS, type MyOrder } from "@/lib/account/data";
import { formatPrice } from "@/lib/money";
import { formatDate, formatDeadline } from "@/lib/order/transfer";
import { artworkImageUrl } from "@/lib/storage";

const PENDING = new Set(["pending_payment", "payment_partial"]);

export function OrderList({ orders }: { orders: MyOrder[] }) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {orders.map((o) => {
        const first = o.lines[0];
        return (
          <li key={o.id} className="flex flex-wrap items-center gap-4 py-4 text-[15px]">
            <div className="grid size-16 shrink-0 place-items-center bg-bg">
              {first?.image_path && (
                <Image
                  src={artworkImageUrl(first.image_path)}
                  alt=""
                  width={64}
                  height={64}
                  className="max-h-16 w-auto object-contain"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                <Link href={`/compte/commandes/${o.number}`} className="hover:underline">
                  Commande {o.number}
                </Link>
              </p>
              <p className="text-text-muted">
                {formatDate(o.created_at)} ·{" "}
                {o.lines.map((l) => `${l.title}${l.artist ? ` (${l.artist})` : ""}`).join(", ")}
              </p>
              {PENDING.has(o.status) && (
                <p className="text-[14px]">
                  Réservée jusqu&apos;au {formatDeadline(o.reserved_until)} —{" "}
                  <strong>
                    <Countdown until={o.reserved_until} />
                  </strong>
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="font-semibold">{formatPrice(o.total_cents)}</p>
              <p className="text-[13px] text-text-muted">{STATUS_LABELS[o.status] ?? o.status}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
