import Link from "next/link";
import { CollectionForm } from "@/components/admin/CollectionForm";
import { AdminTitle } from "@/components/admin/fields";
import { adminReferences } from "@/lib/admin/data";

export const instant = false;

export default async function NewCollectionPage() {
  const refs = await adminReferences();
  return (
    <section className="max-w-4xl space-y-6">
      <Link href="/admin/collections" className="text-[14px] underline underline-offset-4">
        ← Collections
      </Link>
      <AdminTitle>Nouvelle collection</AdminTitle>
      <CollectionForm refs={refs} />
    </section>
  );
}
