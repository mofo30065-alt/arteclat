import Link from "next/link";
import { menuOperation, saveMenu } from "@/app/bif/(gestion)/contenu/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { AdminTitle } from "@/components/admin/fields";
import { StructuredEditor } from "@/components/admin/StructuredEditor";
import { MENU_SPECS } from "@/lib/admin/content-schemas";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

/** Menus (spec 7.3, 16.6) : méga-menus de l'en-tête et colonnes du pied de page. */
export default async function AdminMenusPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("menus")
    .select("id, location, position, content")
    .order("position");
  if (error) throw new Error(error.message);

  const groups = [
    { location: "header" as const, title: "En-tête (méga-menus)", add: "Ajouter un menu" },
    { location: "footer" as const, title: "Pied de page", add: "Ajouter une colonne" },
  ];

  return (
    <section className="max-w-5xl space-y-8">
      <Link href="/bif/contenu" className="text-[14px] underline underline-offset-4">
        ← Contenu
      </Link>
      <AdminTitle>Menus</AdminTitle>
      {groups.map((g) => {
        const rows = data.filter((m) => m.location === g.location);
        return (
          <div key={g.location} className="space-y-3">
            <h2 className="font-heading text-[15px] uppercase tracking-[0.08em]">{g.title}</h2>
            <ol className="space-y-3">
              {rows.map((m, i) => {
                const label = String((m.content as { label?: unknown })?.label ?? "Sans titre");
                return (
                  <li key={m.id} className="rounded-[6px] border border-border bg-white">
                    <details>
                      <summary className="cursor-pointer px-4 py-3 font-semibold">
                        {i + 1}. {label}
                      </summary>
                      <div className="space-y-4 border-t border-border p-4">
                        <div className="flex flex-wrap gap-2">
                          {i > 0 && (
                            <AdminForm
                              action={menuOperation}
                              hidden={{ id: m.id, op: "up", location: g.location }}
                              submitLabel="Monter"
                              variant="outline"
                              className="space-y-0"
                            />
                          )}
                          {i < rows.length - 1 && (
                            <AdminForm
                              action={menuOperation}
                              hidden={{ id: m.id, op: "down", location: g.location }}
                              submitLabel="Descendre"
                              variant="outline"
                              className="space-y-0"
                            />
                          )}
                          <AdminForm
                            action={menuOperation}
                            hidden={{ id: m.id, op: "delete", location: g.location }}
                            submitLabel="Supprimer"
                            variant="outline"
                            confirm={`Supprimer « ${label} » ?`}
                            className="space-y-0"
                          />
                        </div>
                        <AdminForm
                          action={saveMenu}
                          hidden={{ id: m.id }}
                          submitLabel="Enregistrer"
                        >
                          <StructuredEditor
                            name="content"
                            spec={MENU_SPECS[g.location]}
                            defaultValue={m.content}
                            folder="menus"
                            idPrefix={`m-${m.id}`}
                          />
                        </AdminForm>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
            <AdminForm
              action={menuOperation}
              hidden={{ op: "create", location: g.location }}
              submitLabel={g.add}
              variant="outline"
            />
          </div>
        );
      })}
      <p className="text-[13px] text-text-muted">
        Le lien « Renoncer au contrat ici » est obligatoire dans le pied de page : s&apos;il manque,
        le site l&apos;ajoute de lui-même.
      </p>
    </section>
  );
}
