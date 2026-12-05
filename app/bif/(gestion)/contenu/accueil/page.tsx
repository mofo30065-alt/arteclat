import Link from "next/link";
import { homeSectionOperation, saveHomeSection } from "@/app/bif/(gestion)/contenu/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { AdminTitle, Checkbox, SelectInput } from "@/components/admin/fields";
import { StructuredEditor } from "@/components/admin/StructuredEditor";
import { HOME_SECTION_TYPES } from "@/lib/admin/content-schemas";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

/** Sections de l'accueil (spec 8, 16.6) : ordre, activation, contenu. */
export default async function AdminHomePage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("home_sections")
    .select("id, type, position, enabled, content")
    .order("position");
  if (error) throw new Error(error.message);
  // Types retirés (avis, D65) ou non branchés (Instagram, 8.15) : non proposés.
  const sections = data.filter((s) => HOME_SECTION_TYPES[s.type]);

  return (
    <section className="max-w-5xl space-y-6">
      <Link href="/bif/contenu" className="text-[14px] underline underline-offset-4">
        ← Contenu
      </Link>
      <AdminTitle
        actions={
          <Link href="/" target="_blank" className="text-[14px] underline underline-offset-4">
            Voir l&apos;accueil
          </Link>
        }
      >
        Accueil
      </AdminTitle>
      <p className="text-[14px] text-text-muted">
        Les sections s&apos;affichent dans cet ordre. Une section vide ou désactivée est masquée.
      </p>
      <ol className="space-y-3">
        {sections.map((s, i) => {
          const def = HOME_SECTION_TYPES[s.type]!;
          const title =
            s.content && typeof s.content === "object" && "title" in s.content
              ? String((s.content as { title?: unknown }).title ?? "")
              : "";
          return (
            <li key={s.id} className="rounded-[6px] border border-border bg-white">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3">
                  <span className="font-semibold">
                    {i + 1}. {def.label}
                  </span>
                  {title && <span className="text-[13px] text-text-muted">« {title} »</span>}
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-[12px] font-semibold ${
                      s.enabled ? "bg-success/15 text-success" : "bg-bg text-text-muted"
                    }`}
                  >
                    {s.enabled ? "Affichée" : "Masquée"}
                  </span>
                </summary>
                <div className="space-y-4 border-t border-border p-4">
                  <div className="flex flex-wrap gap-2">
                    {i > 0 && (
                      <AdminForm
                        action={homeSectionOperation}
                        hidden={{ id: s.id, op: "up" }}
                        submitLabel="Monter"
                        variant="outline"
                        className="space-y-0"
                      />
                    )}
                    {i < sections.length - 1 && (
                      <AdminForm
                        action={homeSectionOperation}
                        hidden={{ id: s.id, op: "down" }}
                        submitLabel="Descendre"
                        variant="outline"
                        className="space-y-0"
                      />
                    )}
                    <AdminForm
                      action={homeSectionOperation}
                      hidden={{ id: s.id, op: "delete" }}
                      submitLabel="Supprimer"
                      variant="outline"
                      confirm="Supprimer définitivement cette section de l'accueil ?"
                      className="space-y-0"
                    />
                  </div>
                  <AdminForm
                    action={saveHomeSection}
                    hidden={{ id: s.id }}
                    submitLabel="Enregistrer la section"
                  >
                    <Checkbox
                      label="Afficher cette section"
                      name="enabled"
                      form={s.id}
                      defaultChecked={s.enabled}
                    />
                    <StructuredEditor
                      name="content"
                      spec={def.spec}
                      defaultValue={s.content}
                      folder="accueil"
                      idPrefix={`s-${s.id}`}
                    />
                  </AdminForm>
                </div>
              </details>
            </li>
          );
        })}
      </ol>
      <div className="rounded-[6px] border border-border bg-white p-4">
        <AdminForm
          action={homeSectionOperation}
          hidden={{ op: "create" }}
          submitLabel="Ajouter la section"
          variant="outline"
        >
          <SelectInput
            label="Nouvelle section"
            name="type"
            form="nouvelle-section"
            options={Object.entries(HOME_SECTION_TYPES).map(([value, d]) => ({
              value,
              label: d.label,
            }))}
          />
        </AdminForm>
      </div>
    </section>
  );
}
