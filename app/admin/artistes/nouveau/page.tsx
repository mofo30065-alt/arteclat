import Link from "next/link";
import { ArtistForm } from "@/components/admin/ArtistForm";
import { AdminTitle } from "@/components/admin/fields";

export const instant = false;

export default function NewArtistPage() {
  return (
    <section className="max-w-4xl space-y-6">
      <Link href="/admin/artistes" className="text-[14px] underline underline-offset-4">
        ← Artistes
      </Link>
      <AdminTitle>Nouvel artiste</AdminTitle>
      <ArtistForm />
    </section>
  );
}
