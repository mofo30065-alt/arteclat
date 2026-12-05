import { saveArtwork } from "@/app/bif/(gestion)/oeuvres/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { Section, SelectInput, TextArea, TextInput } from "@/components/admin/fields";
import {
  AccordionsEditor,
  VariantsEditor,
  type VariantRow,
} from "@/components/admin/RepeatEditors";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { ARTWORK_STATUS_LABELS, FORMAT_LABELS } from "@/lib/admin/catalog";
import { CATEGORY_KIND_LABELS, type adminReferences } from "@/lib/admin/data";
import { centsToInput } from "@/lib/admin/form";
import type { Database } from "@/lib/database.types";

type Artwork = Database["public"]["Tables"]["artworks"]["Row"];
type Refs = Awaited<ReturnType<typeof adminReferences>>;

const parisDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(iso)) : "";

/** Formulaire complet d'une œuvre (spec 16.2), en création comme en modification. */
export function ArtworkForm({
  artwork,
  refs,
  links = [],
  variants = [],
}: {
  artwork?: Artwork;
  refs: Refs;
  links?: string[];
  variants?: VariantRow[];
}) {
  const a = artwork;
  const locked = a && (a.status === "reserved" || a.status === "sold");
  const accordions = Array.isArray(a?.accordions)
    ? (a.accordions as { title?: string; html?: string }[]).map((x) => ({
        title: x.title ?? "",
        html: x.html ?? "",
      }))
    : [];
  const byKind = new Map<string, Refs["manualCollections"]>();
  for (const c of refs.manualCollections) byKind.set(c.kind, [...(byKind.get(c.kind) ?? []), c]);

  return (
    <AdminForm action={saveArtwork} hidden={a ? { id: a.id } : undefined}>
      <Section title="Identité">
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput label="Titre" name="title" defaultValue={a?.title} required maxLength={200} />
          <TextInput
            label="Adresse (slug)"
            name="slug"
            defaultValue={a?.slug}
            hint={
              a
                ? "Changer l'adresse casse les liens déjà partagés vers cette fiche."
                : "Laissez vide : elle est créée à partir du titre."
            }
          />
          <SelectInput
            label="Artiste"
            name="artist_id"
            required
            defaultValue={a?.artist_id}
            options={[
              { value: "", label: "— Choisir —" },
              ...refs.artists.map((x) => ({ value: x.id, label: x.name })),
            ]}
          />
          <SelectInput
            label="Catalogue"
            name="catalogue_id"
            required
            defaultValue={a?.catalogue_id}
            options={[
              { value: "", label: "— Choisir —" },
              ...refs.catalogues.map((x) => ({ value: x.id, label: x.name })),
            ]}
          />
          <TextInput
            label="Type affiché"
            name="type_label"
            defaultValue={a?.type_label}
            placeholder="Tableau, Sérigraphie…"
          />
          <TextInput label="Référence" name="reference" defaultValue={a?.reference} />
        </div>
      </Section>

      <Section title="Nature et tirage">
        <div className="grid gap-4 md:grid-cols-3">
          <SelectInput
            label="Pièce"
            name="kind"
            defaultValue={a?.kind ?? "unique"}
            options={[
              { value: "unique", label: "Pièce unique" },
              { value: "edition", label: "Édition (plusieurs exemplaires)" },
            ]}
          />
          <TextInput
            label="Tirage total"
            name="edition_size"
            inputMode="numeric"
            defaultValue={a?.edition_size}
            hint="Édition : nombre d'exemplaires du tirage."
          />
          <TextInput
            label="Numéro d'exemplaire"
            name="edition_number"
            defaultValue={a?.edition_number}
            placeholder="12/50"
          />
          <TextInput
            label="Exemplaires disponibles"
            name="stock"
            inputMode="numeric"
            defaultValue={a?.stock ?? 1}
            hint="Édition uniquement. À 0, l'œuvre passe « vendue »."
          />
          <TextInput label="Technique" name="technique" defaultValue={a?.technique} />
          <TextInput label="Support" name="support" defaultValue={a?.support} />
          <TextInput
            label="Signature"
            name="signature"
            defaultValue={a?.signature}
            placeholder="Signée en bas à droite"
          />
          <TextInput
            label="N° de certificat"
            name="certificate_number"
            defaultValue={a?.certificate_number}
            hint="Sinon : numéro de commande et de ligne."
          />
        </div>
      </Section>

      <Section title="Dimensions et format">
        <div className="grid gap-4 md:grid-cols-4">
          <TextInput
            label="Largeur (cm)"
            name="width_cm"
            inputMode="decimal"
            defaultValue={a?.width_cm}
          />
          <TextInput
            label="Hauteur (cm)"
            name="height_cm"
            inputMode="decimal"
            defaultValue={a?.height_cm}
          />
          <TextInput
            label="Profondeur (cm)"
            name="depth_cm"
            inputMode="decimal"
            defaultValue={a?.depth_cm}
          />
          <SelectInput
            label="Format"
            name="format"
            defaultValue={a?.format ?? ""}
            hint="Automatique : d'après le plus grand côté."
            options={[
              { value: "", label: "Automatique" },
              ...Object.entries(FORMAT_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
      </Section>

      <Section title="Prix">
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput
            label="Prix TTC (€)"
            name="price"
            inputMode="decimal"
            required
            defaultValue={centsToInput(a?.price_cents)}
            hint="Avec des formats de tirage : remplacé par le prix du plus petit format."
          />
          <TextInput
            label="Prix barré (€)"
            name="compare_at"
            inputMode="decimal"
            defaultValue={centsToInput(a?.compare_at_cents)}
            hint="Facultatif, supérieur au prix."
          />
        </div>
      </Section>

      <Section
        title="Formats de tirage"
        description="Pour une photographie vendue en plusieurs tailles. Le stock reste celui de l'œuvre."
      >
        <VariantsEditor defaultValue={variants} />
      </Section>

      <Section title="Classement">
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput
            label="Couleurs"
            name="colors"
            defaultValue={a?.colors.join(", ")}
            hint="Séparées par des virgules."
          />
          <TextInput
            label="Mots-clés"
            name="tags"
            defaultValue={a?.tags.join(", ")}
            hint="Séparés par des virgules (ex. street-art)."
          />
          <TextInput label="Style" name="style" defaultValue={a?.style} />
          <TextInput label="Sujet" name="subject" defaultValue={a?.subject} />
        </div>
        <div>
          <p className="mb-2 text-[13px] font-semibold">Collections</p>
          <input
            type="hidden"
            name="manual_ids"
            value={refs.manualCollections.map((c) => c.id).join(",")}
          />
          <div className="grid max-h-72 gap-4 overflow-y-auto rounded-[6px] border border-border p-3 md:grid-cols-3">
            {[...byKind.entries()].map(([kind, list]) => (
              <fieldset key={kind}>
                <legend className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                  {CATEGORY_KIND_LABELS[kind] ?? kind}
                </legend>
                <ul className="space-y-1">
                  {list.map((c) => (
                    <li key={c.id}>
                      <label className="flex items-center gap-2 text-[13px]">
                        <input
                          type="checkbox"
                          name="collections"
                          value={c.id}
                          defaultChecked={links.includes(c.id)}
                          className="h-4 w-4 accent-text"
                        />
                        {c.name}
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            ))}
          </div>
          <p className="mt-1 text-[12px] text-text-muted">
            Les collections à règle (prix, format, artiste, nouveautés) se remplissent seules.
          </p>
        </div>
      </Section>

      <Section title="Textes">
        <RichTextEditor
          label="Résumé (sous le prix)"
          name="summary_html"
          defaultValue={a?.summary_html}
          minHeight={90}
        />
        <RichTextEditor
          label="Description"
          name="description_html"
          defaultValue={a?.description_html}
          minHeight={200}
        />
        <div>
          <p className="mb-2 text-[13px] font-semibold">Accordéons personnalisés</p>
          <AccordionsEditor defaultValue={accordions} />
        </div>
      </Section>

      <Section title="Référencement">
        <TextInput
          label="Titre pour Google"
          name="seo_title"
          defaultValue={a?.seo_title}
          maxLength={70}
          hint="70 caractères au plus. Vide : titre et artiste."
        />
        <TextArea
          label="Description pour Google"
          name="seo_description"
          defaultValue={a?.seo_description}
          rows={2}
          maxLength={170}
          hint="160 caractères environ."
        />
      </Section>

      <Section title="Publication">
        <div className="grid gap-4 md:grid-cols-2">
          {locked ? (
            <p className="text-[14px]">
              Statut : <strong>{ARTWORK_STATUS_LABELS[a.status]}</strong> (modifiable par les
              actions ci-dessus ou la commande).
            </p>
          ) : (
            <SelectInput
              label="Statut"
              name="status"
              defaultValue={a?.status ?? "draft"}
              options={[
                { value: "draft", label: "Brouillon (invisible)" },
                { value: "available", label: "En vente" },
                { value: "hidden", label: "Masquée" },
              ]}
            />
          )}
          <TextInput
            label="Date de mise en ligne"
            name="published_at"
            type="date"
            defaultValue={parisDate(a?.published_at ?? null)}
            hint="Ordre des nouveautés. Une date future programme la mise en ligne."
          />
        </div>
      </Section>
    </AdminForm>
  );
}
