import Link from "next/link";
import type { Availability, ArtworkDetail } from "@/lib/catalog/artwork-content";
import { AvailabilityAlertForm } from "./AlertForms";

/**
 * État de disponibilité de la fiche (spec 10.1, point 6), à la place de l'adresse de galerie du
 * site de référence. Textes de la spec 24.6, sans nommer le moyen de paiement (D34).
 */
export function AvailabilityBlock({
  artwork: a,
  state,
  shippingDelay,
}: {
  artwork: Pick<ArtworkDetail, "slug" | "kind" | "stock" | "artist">;
  state: Availability;
  shippingDelay: string;
}) {
  if (state.state === "available") {
    return (
      <p className="mt-6 flex items-start gap-2 text-[15px]">
        <span aria-hidden="true" className="mt-2 size-2 shrink-0 rounded-full bg-success" />
        <span>
          <strong>Disponible</strong> — expédiée sous {shippingDelay} après réception du paiement.
          {a.kind === "edition" && a.stock > 1 && ` ${a.stock} exemplaires disponibles.`}
        </span>
      </p>
    );
  }
  if (state.state === "reserved") {
    return (
      <div className="mt-6 rounded-[6px] border border-warning/30 bg-warning/10 p-4 text-[15px]">
        <p className="flex items-start gap-2">
          <span aria-hidden="true" className="mt-2 size-2 shrink-0 rounded-full bg-warning" />
          <span>
            <strong>Réservée</strong> par un autre collectionneur
            {state.until ? ` jusqu'au ${state.until}` : ""}.
          </span>
        </p>
        <AvailabilityAlertForm slug={a.slug} />
      </div>
    );
  }
  const others = a.artist.href ?? `/collections/toutes-les-oeuvres?artiste=${a.artist.slug}`;
  return (
    <p className="mt-6 text-[15px]">
      <strong>Vendue</strong> —{" "}
      <Link href={others} className="underline underline-offset-4">
        Découvrir d&apos;autres œuvres de {a.artist.name}
      </Link>
    </p>
  );
}
