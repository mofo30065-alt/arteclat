import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteCollection } from "@/app/bif/(gestion)/collections/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { CollectionForm } from "@/components/admin/CollectionForm";
import { AdminTitle } from "@/components/admin/fields";
import { adminReferences } from "@/lib/admin/data";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditCollectionPage({ params }: PageProps<"/bif/collections/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: category }, { data: links }, refs] = await Promise.all([
    supabase.from("categories").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("artwork_categories")
      .select("position, artworks ( slug )")
      .eq("category_id", id)
      .order("position")
      .limit(2000),
    adminReferences(),
  ]);
  if (!category) notFound();
  const slugs = (links ?? []).map((l) => l.artworks?.slug).filter((s): s is string => !!s);

  return (
    <section className="max-w-4xl space-y-6">
      <Link href="/bif/collections" className="text-[14px] underline underline-offset-4">
        ← Collections
      </Link>
      <AdminTitle>{category.name}</AdminTitle>
      {category.visible && (
        <p className="text-[14px]">
          <Link href={`/collections/${category.slug}`} target="_blank" className="underline">
            Voir la collection sur le site
          </Link>
        </p>
      )}
      <CollectionForm category={category} refs={refs} manualSlugs={slugs} />
      <AdminForm
        action={deleteCollection}
        hidden={{ id: category.id }}
        submitLabel="Supprimer la collection"
        variant="outline"
        confirm="Supprimer cette collection ? Les liens des menus qui y mènent ne fonctionneront plus."
      />
    </section>
  );
}
