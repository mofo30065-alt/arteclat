import Link from "next/link";
import { notFound } from "next/navigation";
import { artworkOperation } from "@/app/bif/(gestion)/oeuvres/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { ArtworkForm } from "@/components/admin/ArtworkForm";
import { ArtworkPhotos } from "@/components/admin/ArtworkPhotos";
import { AdminTitle, Section } from "@/components/admin/fields";
import { ARTWORK_STATUS_LABELS } from "@/lib/admin/catalog";
import { adminReferences } from "@/lib/admin/data";
import { formatDeadline } from "@/lib/order/transfer";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditArtworkPage({ params }: PageProps<"/bif/oeuvres/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: a }, { data: images }, { data: links }, { data: variants }, refs] =
    await Promise.all([
      supabase.from("artworks").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("artwork_images")
        .select("id, path, width, height, alt, is_in_situ")
        .eq("artwork_id", id)
        .order("position"),
      supabase.from("artwork_categories").select("category_id").eq("artwork_id", id),
      supabase
        .from("artwork_variants")
        .select("id, label, price_cents, width_cm, height_cm, finish, enabled")
        .eq("artwork_id", id)
        .order("position"),
      adminReferences(),
    ]);
  if (!a) notFound();

  const { data: order } = a.reserved_order_id
    ? await supabase
        .from("orders")
        .select("id, number")
        .eq("id", a.reserved_order_id)
        .maybeSingle()
    : { data: null };

  const ops: { op: string; label: string; confirm?: string; show: boolean }[] = [
    {
      op: "publish",
      label: "Mettre en vente",
      show: a.status === "hidden" || a.status === "draft",
    },
    { op: "hide", label: "Masquer du site", show: a.status === "available" },
    {
      op: "mark_sold",
      label: a.kind === "edition" ? "Un exemplaire vendu hors site" : "Marquer vendue (hors site)",
      confirm:
        a.kind === "edition"
          ? "Enregistrer la vente d'un exemplaire hors site ? Le stock baissera d'une unité."
          : "Marquer cette œuvre vendue (vente hors site) ? Elle ne pourra plus être commandée.",
      show: ["available", "hidden", "draft"].includes(a.status),
    },
    {
      op: "release",
      label: "Libérer la réservation",
      confirm: order
        ? `Libérer l'œuvre annule la commande ${order.number} et prévient le client. Continuer ?`
        : "Remettre l'œuvre en vente ?",
      show: a.status === "reserved",
    },
    { op: "duplicate", label: "Dupliquer", show: true },
    {
      op: "delete",
      label: "Supprimer",
      confirm: "Supprimer définitivement cette œuvre ? Cette action est irréversible.",
      show: a.status !== "reserved" && a.status !== "sold",
    },
  ];

  return (
    <section className="max-w-5xl space-y-6">
      <Link href="/bif/oeuvres" className="text-[14px] underline underline-offset-4">
        ← Œuvres
      </Link>
      <AdminTitle>{a.title}</AdminTitle>
      <p className="text-[14px]">
        Statut : <strong>{ARTWORK_STATUS_LABELS[a.status]}</strong>
        {a.status === "reserved" && a.reserved_until && (
          <> jusqu&apos;au {formatDeadline(a.reserved_until)}</>
        )}
        {order && (
          <>
            {" "}
            — commande{" "}
            <Link href={`/bif/commandes/${order.id}`} className="underline">
              {order.number}
            </Link>
          </>
        )}
        {(a.status === "available" || a.status === "reserved" || a.status === "sold") && (
          <>
            {" · "}
            <Link href={`/oeuvres/${a.slug}`} className="underline" target="_blank">
              Voir la fiche sur le site
            </Link>
          </>
        )}
      </p>

      <div className="flex flex-wrap gap-3">
        {ops
          .filter((o) => o.show)
          .map((o) => (
            <AdminForm
              key={o.op}
              action={artworkOperation}
              hidden={{ id: a.id, op: o.op }}
              submitLabel={o.label}
              confirm={o.confirm}
              variant="outline"
              className="space-y-0"
            />
          ))}
      </div>

      <Section title="Photos" description="Glissez les photos pour changer l'ordre. La première sert de vignette.">
        <ArtworkPhotos
          artworkId={a.id}
          slug={a.slug}
          title={a.title}
          initial={(images ?? []).map((i) => ({
            id: i.id,
            path: i.path,
            width: i.width,
            height: i.height,
            alt: i.alt ?? "",
            is_in_situ: i.is_in_situ,
          }))}
        />
      </Section>

      <ArtworkForm
        artwork={a}
        refs={refs}
        links={(links ?? []).map((l) => l.category_id)}
        variants={(variants ?? []).map((v) => ({ ...v, id: v.id }))}
      />
    </section>
  );
}
