import { saveArtist } from "@/app/bif/(gestion)/artistes/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { Checkbox, Section, TextInput } from "@/components/admin/fields";
import { ImageInput } from "@/components/admin/ImageInput";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import type { Database } from "@/lib/database.types";

type Artist = Database["public"]["Tables"]["artists"]["Row"];

export function ArtistForm({ artist }: { artist?: Artist }) {
  const a = artist;
  const links = (a?.links ?? {}) as { website?: string; instagram?: string };
  return (
    <AdminForm action={saveArtist} hidden={a ? { id: a.id } : undefined}>
      <Section title="Artiste">
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput label="Nom" name="name" defaultValue={a?.name} required maxLength={120} />
          <TextInput
            label="Adresse (slug)"
            name="slug"
            defaultValue={a?.slug}
            hint={a ? "La changer casse les liens existants." : "Vide : créée à partir du nom."}
          />
          <TextInput
            label="Disciplines"
            name="disciplines"
            defaultValue={a?.disciplines.join(", ")}
            hint="Séparées par des virgules (peinture, sérigraphie…)."
          />
          <TextInput
            label="Ordre d'affichage"
            name="sort_order"
            inputMode="numeric"
            defaultValue={a?.sort_order ?? 0}
            hint="Les plus petits en premier."
          />
          <TextInput
            label="Site de l'artiste"
            name="website"
            type="url"
            defaultValue={links.website}
            placeholder="https://"
          />
          <TextInput
            label="Instagram"
            name="instagram"
            type="url"
            defaultValue={links.instagram}
            placeholder="https://www.instagram.com/…"
          />
        </div>
        <Checkbox
          label="Mettre en avant (artiste phare)"
          name="featured"
          defaultChecked={a?.featured}
        />
        {!a && (
          <Checkbox
            label="Créer la collection de l'artiste"
            name="create_collection"
            defaultChecked
            hint="Page qui réunit automatiquement toutes ses œuvres."
          />
        )}
      </Section>
      <Section title="Photo et biographie">
        <ImageInput
          label="Photo"
          name="photo_path"
          defaultValue={a?.photo_path}
          folder="artistes"
        />
        <RichTextEditor
          label="Biographie"
          name="bio_html"
          defaultValue={a?.bio_html}
          minHeight={220}
        />
      </Section>
    </AdminForm>
  );
}
