import { saveCollection } from "@/app/bif/(gestion)/collections/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { Checkbox, Section, SelectInput, TextArea, TextInput } from "@/components/admin/fields";
import { ImageInput } from "@/components/admin/ImageInput";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { FORMAT_LABELS } from "@/lib/admin/catalog";
import { CATEGORY_KIND_LABELS, type adminReferences } from "@/lib/admin/data";
import { centsToInput } from "@/lib/admin/form";
import type { Database } from "@/lib/database.types";

type Category = Database["public"]["Tables"]["categories"]["Row"];
type Refs = Awaited<ReturnType<typeof adminReferences>>;
type Rule = {
  all?: boolean;
  newest?: number;
  min_price_cents?: number;
  max_price_cents?: number;
  catalogue?: string;
  format?: string;
  artist_id?: string;
};

function ruleMode(r: Rule | null): string {
  if (!r || Object.keys(r).length === 0) return "manual";
  if (r.all) return "all";
  if (r.newest) return "newest";
  if (r.artist_id) return "artist";
  if (r.format) return "format";
  if (r.min_price_cents !== undefined || r.max_price_cents !== undefined) return "price";
  return "manual";
}

export function CollectionForm({
  category,
  refs,
  manualSlugs = [],
}: {
  category?: Category;
  refs: Refs;
  manualSlugs?: string[];
}) {
  const c = category;
  const rule = (c?.rule ?? null) as Rule | null;
  return (
    <AdminForm action={saveCollection} hidden={c ? { id: c.id } : undefined}>
      <Section title="Collection">
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput label="Nom" name="name" defaultValue={c?.name} required />
          <TextInput
            label="Adresse (slug)"
            name="slug"
            defaultValue={c?.slug}
            hint={
              c
                ? "La changer casse les liens des menus et de l'accueil."
                : "Vide : créée à partir du nom."
            }
          />
          <SelectInput
            label="Type"
            name="kind"
            defaultValue={c?.kind ?? "selection"}
            options={Object.entries(CATEGORY_KIND_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <SelectInput
            label="Collection parente"
            name="parent_id"
            defaultValue={c?.parent_id}
            options={[
              { value: "", label: "Aucune" },
              ...refs.categories
                .filter((x) => x.id !== c?.id)
                .map((x) => ({
                  value: x.id,
                  label: `${x.name} (${CATEGORY_KIND_LABELS[x.kind]})`,
                })),
            ]}
          />
          <TextInput
            label="Ordre"
            name="sort_order"
            inputMode="numeric"
            defaultValue={c?.sort_order ?? 0}
          />
        </div>
        <Checkbox
          label="Visible sur le site"
          name="visible"
          defaultChecked={c ? c.visible : true}
          hint="Décochée : la page de la collection et ses liens de menu sont masqués."
        />
      </Section>

      <Section title="En-tête de la page">
        <div className="grid gap-4 md:grid-cols-3">
          <TextInput label="Sur-titre" name="eyebrow" defaultValue={c?.eyebrow} />
          <TextInput label="Titre" name="heading" defaultValue={c?.heading} hint="Vide : le nom." />
          <TextInput label="Sous-titre" name="subheading" defaultValue={c?.subheading} />
        </div>
        <ImageInput
          label="Visuel"
          name="image_path"
          defaultValue={c?.image_path}
          folder="categories"
        />
        <RichTextEditor
          label="Texte d'introduction (référencement)"
          name="intro_html"
          defaultValue={c?.intro_html}
        />
      </Section>

      <Section
        title="Œuvres de la collection"
        description={
          c?.kind === "catalogue"
            ? "Un catalogue réunit les œuvres dont c'est le catalogue principal ; la sélection ci-dessous en ajoute d'autres."
            : "Règle automatique, ou sélection manuelle dans l'ordre voulu (les deux s'additionnent)."
        }
      >
        <div className="grid gap-4 md:grid-cols-3">
          <SelectInput
            label="Règle"
            name="rule_mode"
            defaultValue={ruleMode(rule)}
            options={[
              { value: "manual", label: "Aucune (sélection manuelle)" },
              { value: "all", label: "Toutes les œuvres" },
              { value: "newest", label: "Les dernières nouveautés" },
              { value: "price", label: "Fourchette de prix" },
              { value: "format", label: "Format" },
              { value: "artist", label: "Artiste" },
            ]}
          />
          <TextInput
            label="Nouveautés : nombre"
            name="rule_newest"
            inputMode="numeric"
            defaultValue={rule?.newest}
          />
          <SelectInput
            label="Format"
            name="rule_format"
            defaultValue={rule?.format}
            options={[
              { value: "", label: "—" },
              ...Object.entries(FORMAT_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
          <TextInput
            label="Prix minimum (€)"
            name="rule_min"
            inputMode="decimal"
            defaultValue={centsToInput(rule?.min_price_cents)}
          />
          <TextInput
            label="Prix maximum (€)"
            name="rule_max"
            inputMode="decimal"
            defaultValue={centsToInput(rule?.max_price_cents)}
          />
          <SelectInput
            label="Limité au catalogue"
            name="rule_catalogue"
            defaultValue={rule?.catalogue}
            options={[
              { value: "", label: "Tous" },
              ...refs.catalogues.map((x) => ({ value: x.slug, label: x.name })),
            ]}
          />
          <SelectInput
            label="Artiste"
            name="rule_artist"
            defaultValue={rule?.artist_id}
            options={[
              { value: "", label: "—" },
              ...refs.artists.map((x) => ({ value: x.id, label: x.name })),
            ]}
          />
        </div>
        <TextArea
          label={`Sélection manuelle (${manualSlugs.length} œuvre${manualSlugs.length > 1 ? "s" : ""})`}
          name="manual"
          defaultValue={manualSlugs.join("\n")}
          rows={8}
          hint="Une œuvre par ligne, dans l'ordre d'affichage : son adresse (slug) ou le lien de sa fiche."
        />
      </Section>
    </AdminForm>
  );
}
