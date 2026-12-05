import Link from "next/link";
import { ArtworkForm } from "@/components/admin/ArtworkForm";
import { AdminTitle } from "@/components/admin/fields";
import { adminReferences } from "@/lib/admin/data";

export const instant = false;

export default async function NewArtworkPage() {
  const refs = await adminReferences();
  return (
    <section className="max-w-5xl space-y-6">
      <Link href="/admin/oeuvres" className="text-[14px] underline underline-offset-4">
        ← Œuvres
      </Link>
      <AdminTitle>Nouvelle œuvre</AdminTitle>
      <p className="text-[14px] text-text-muted">
        Les photos s&apos;ajoutent une fois l&apos;œuvre créée. Enregistrez d&apos;abord en
        brouillon si elle n&apos;est pas prête.
      </p>
      <ArtworkForm refs={refs} />
    </section>
  );
}
