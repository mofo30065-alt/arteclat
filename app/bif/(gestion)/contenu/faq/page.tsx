import Link from "next/link";
import { faqOperation, saveFaq } from "@/app/bif/(gestion)/contenu/actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { AdminTitle, Section, TextInput } from "@/components/admin/fields";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

/** FAQ (spec 16.6) : questions par thème, dans l'ordre d'affichage. */
export default async function AdminFaqPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("faq")
    .select("id, category, question, answer_html, position")
    .order("position");
  if (error) throw new Error(error.message);
  return (
    <section className="max-w-4xl space-y-6">
      <Link href="/bif/contenu" className="text-[14px] underline underline-offset-4">
        ← Contenu
      </Link>
      <AdminTitle>FAQ</AdminTitle>
      <ol className="space-y-3">
        {data.map((q, i) => (
          <li key={q.id} className="rounded-[6px] border border-border bg-white">
            <details>
              <summary className="cursor-pointer px-4 py-3">
                <span className="font-semibold">{q.question}</span>
                {q.category && (
                  <span className="ml-2 text-[12px] text-text-muted">{q.category}</span>
                )}
              </summary>
              <div className="space-y-4 border-t border-border p-4">
                <AdminForm action={saveFaq} hidden={{ id: q.id }}>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextInput
                      label="Question"
                      name="question"
                      form={q.id}
                      defaultValue={q.question}
                      required
                    />
                    <TextInput
                      label="Thème"
                      name="category"
                      form={q.id}
                      defaultValue={q.category}
                      placeholder="Paiement, Livraison…"
                    />
                  </div>
                  <RichTextEditor label="Réponse" name="answer_html" defaultValue={q.answer_html} />
                </AdminForm>
                <div className="flex flex-wrap gap-2">
                  {i > 0 && (
                    <AdminForm
                      action={faqOperation}
                      hidden={{ id: q.id, op: "up" }}
                      submitLabel="Monter"
                      variant="outline"
                      className="space-y-0"
                    />
                  )}
                  {i < data.length - 1 && (
                    <AdminForm
                      action={faqOperation}
                      hidden={{ id: q.id, op: "down" }}
                      submitLabel="Descendre"
                      variant="outline"
                      className="space-y-0"
                    />
                  )}
                  <AdminForm
                    action={faqOperation}
                    hidden={{ id: q.id, op: "delete" }}
                    submitLabel="Supprimer"
                    variant="outline"
                    confirm="Supprimer cette question ?"
                    className="space-y-0"
                  />
                </div>
              </div>
            </details>
          </li>
        ))}
      </ol>
      <Section title="Nouvelle question">
        <AdminForm action={saveFaq} submitLabel="Ajouter la question">
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput label="Question" name="question" form="nouvelle" required />
            <TextInput
              label="Thème"
              name="category"
              form="nouvelle"
              placeholder="Paiement, Livraison…"
            />
          </div>
          <RichTextEditor label="Réponse" name="answer_html" />
        </AdminForm>
      </Section>
    </section>
  );
}
