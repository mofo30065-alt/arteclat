import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteArtist } from "@/app/bif/(gestion)/artistes/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { ArtistForm } from "@/components/admin/ArtistForm";
import { AdminTitle } from "@/components/admin/fields";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditArtistPage({ params }: PageProps<"/bif/artistes/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: artist }, { count }] = await Promise.all([
    supabase.from("artists").select("*").eq("id", id).maybeSingle(),
    supabase.from("artworks").select("id", { count: "exact", head: true }).eq("artist_id", id),
  ]);
  if (!artist) notFound();
  return (
    <section className="max-w-4xl space-y-6">
      <Link href="/bif/artistes" className="text-[14px] underline underline-offset-4">
        ← Artistes
      </Link>
      <AdminTitle>{artist.name}</AdminTitle>
      <p className="text-[14px]">
        <Link href={`/bif/oeuvres?artiste=${artist.id}`} className="underline">
          {count ?? 0} œuvre{(count ?? 0) > 1 ? "s" : ""} au catalogue
        </Link>
      </p>
      <ArtistForm artist={artist} />
      {(count ?? 0) === 0 && (
        <AdminForm
          action={deleteArtist}
          hidden={{ id: artist.id }}
          submitLabel="Supprimer l'artiste"
          variant="outline"
          confirm="Supprimer définitivement cet artiste et sa collection ?"
        />
      )}
    </section>
  );
}
