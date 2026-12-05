import Link from "next/link";
import { notFound } from "next/navigation";
import { deletePage, restorePageVersion, savePage } from "@/app/bif/(gestion)/contenu/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { AdminTitle, Section, SelectInput, TextArea, TextInput } from "@/components/admin/fields";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { TOKEN_NAMES } from "@/lib/content/tokens";
import { formatDateTime } from "@/lib/order/transfer";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

/** Édition d'une page (« nouvelle » : création). Chaque enregistrement garde la version précédente. */
export default async function EditPagePage({ params }: PageProps<"/bif/contenu/pages/[slug]">) {
  const { slug } = await params;
  const creating = slug === "nouvelle";
  const supabase = await createClient();
  const [{ data: page }, { data: versions }] = creating
    ? [{ data: null }, { data: [] }]
    : await Promise.all([
        supabase.from("pages").select("*").eq("slug", slug).maybeSingle(),
        supabase
          .from("page_versions")
          .select("id, version, title, created_at")
          .eq("slug", slug)
          .order("version", { ascending: false })
          .limit(20),
      ]);
  if (!creating && !page) notFound();
  const seo = (page?.seo ?? {}) as { title?: string | null; description?: string | null };

  return (
    <section className="max-w-4xl space-y-6">
      <Link href="/bif/contenu/pages" className="text-[14px] underline underline-offset-4">
        ← Pages
      </Link>
      <AdminTitle>{page ? page.title : "Nouvelle page"}</AdminTitle>
      {page && (
        <p className="text-[13px] text-text-muted">
          Version {page.version}, modifiée le {formatDateTime(page.updated_at)}.
        </p>
      )}
      <AdminForm action={savePage} hidden={page ? { existing: page.slug } : undefined}>
        <Section title="Page">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput label="Titre" name="title" defaultValue={page?.title} required />
            {creating ? (
              <TextInput label="Adresse" name="slug" required hint="Ex. qui-sommes-nous, cgv." />
            ) : (
              <p className="text-[14px]">
                Adresse : <code>{page!.slug}</code>
              </p>
            )}
            <SelectInput
              label="Type"
              name="kind"
              defaultValue={page?.kind ?? "content"}
              options={[
                { value: "content", label: "Page de contenu" },
                { value: "legal", label: "Page légale (CGV, mentions…)" },
              ]}
            />
          </div>
          <RichTextEditor
            label="Texte"
            name="body_html"
            defaultValue={page?.body_html}
            minHeight={360}
          />
          <p className="text-[13px] text-text-muted">
            Repères remplacés à l&apos;affichage par les valeurs des Paramètres :{" "}
            {TOKEN_NAMES.map((t) => `{{${t}}}`).join(" · ")}. Adresse publique :{" "}
            {page ? (
              <code>{page.kind === "legal" ? `/legal/${page.slug}` : `/pages/${page.slug}`}</code>
            ) : (
              "/pages/… (contenu) ou /legal/… (page légale)"
            )}
            .
          </p>
        </Section>
        <Section title="Référencement">
          <TextInput
            label="Titre pour Google"
            name="seo_title"
            defaultValue={seo.title}
            maxLength={70}
          />
          <TextArea
            label="Description pour Google"
            name="seo_description"
            defaultValue={seo.description}
            rows={2}
            maxLength={170}
          />
        </Section>
      </AdminForm>

      {versions && versions.length > 0 && (
        <Section title="Versions précédentes">
          <ul className="divide-y divide-border">
            {versions.map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2 text-[14px]"
              >
                <span>
                  Version {v.version} — {v.title}{" "}
                  <span className="text-text-muted">({formatDateTime(v.created_at)})</span>
                </span>
                <AdminForm
                  action={restorePageVersion}
                  hidden={{ version_id: String(v.id) }}
                  submitLabel="Rétablir"
                  variant="outline"
                  confirm={`Rétablir la version ${v.version} ? La version actuelle restera dans l'historique.`}
                  className="space-y-0"
                />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {page && (
        <AdminForm
          action={deletePage}
          hidden={{ slug: page.slug }}
          submitLabel="Supprimer la page"
          variant="outline"
          confirm="Supprimer cette page et son historique ?"
        />
      )}
    </section>
  );
}
