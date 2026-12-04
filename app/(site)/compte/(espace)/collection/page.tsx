import Image from "next/image";
import Link from "next/link";
import { IconDownload } from "@/components/ui/icons";
import { formatDate } from "@/lib/order/transfer";
import { artworkImageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

const OWNED = ["paid", "preparing", "shipped", "delivered", "withdrawal_requested"] as const;

/** Ma collection (spec 15) : œuvres payées et leur certificat d'authenticité. */
export default async function CollectionPage() {
  const supabase = await createClient();
  const { data: orders, error } = await supabase
    .from("orders")
    .select("number, access_token, paid_at, order_items ( snapshot, created_at )")
    .in("status", [...OWNED])
    .order("paid_at", { ascending: false });
  if (error) throw new Error(error.message);

  const works = (orders ?? []).flatMap((o) =>
    [...o.order_items]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((it, i) => {
        const s = (it.snapshot ?? {}) as Record<string, string | null>;
        return {
          key: `${o.number}-${i}`,
          title: s.title ?? "Œuvre",
          artist: s.artist ?? "",
          slug: s.slug ?? null,
          image: s.image_path ?? null,
          paid: o.paid_at ? formatDate(o.paid_at) : "",
          certificate: `/commande/confirmation/${o.number}/certificat/${i + 1}?t=${o.access_token}`,
          number: o.number,
        };
      }),
  );

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-[24px] uppercase tracking-[0.06em]">Ma collection</h1>
      {works.length === 0 ? (
        <p className="text-text-muted">
          Vos œuvres apparaîtront ici dès réception de votre paiement, avec leur certificat
          d&apos;authenticité.
        </p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {works.map((w) => (
            <li key={w.key} className="space-y-3 rounded-[6px] border border-border p-4">
              <div className="grid aspect-square place-items-center bg-bg">
                {w.image && (
                  <Image
                    src={artworkImageUrl(w.image)}
                    alt=""
                    width={300}
                    height={300}
                    className="max-h-full w-auto object-contain"
                  />
                )}
              </div>
              <div>
                <p className="font-bold uppercase tracking-[0.04em]">{w.artist}</p>
                {w.slug ? (
                  <Link href={`/oeuvres/${w.slug}`} className="hover:underline">
                    {w.title}
                  </Link>
                ) : (
                  <p>{w.title}</p>
                )}
                <p className="text-[13px] text-text-muted">
                  Acquise le {w.paid} · commande {w.number}
                </p>
              </div>
              <a
                href={w.certificate}
                download
                className="inline-flex items-center gap-2 text-[14px] font-semibold underline underline-offset-4"
              >
                <IconDownload size={16} />
                Certificat d&apos;authenticité (PDF)
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
