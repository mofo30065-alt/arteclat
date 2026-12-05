import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Pages de contenu, pages légales et FAQ (phase 10), mises en cache et rafraîchies quand l'admin
 * les modifie (`updateTag("pages")`, `updateTag("faq")`).
 */

export type PageKind = "content" | "legal";

export type ContentPage = {
  slug: string;
  title: string;
  kind: PageKind;
  bodyHtml: string;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
};

export type FaqItem = { id: string; category: string; question: string; answerHtml: string };

/** Adresse publique d'une page selon son type. */
export const pageHref = (p: { slug: string; kind: PageKind }) =>
  p.kind === "legal" ? `/legal/${p.slug}` : `/pages/${p.slug}`;

export async function getPages(): Promise<ContentPage[]> {
  "use cache";
  cacheTag("pages");
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("pages")
    .select("slug, title, kind, body_html, seo, updated_at")
    .order("title");
  if (error) throw new Error(`Lecture des pages impossible : ${error.message}`);
  return data.map((p) => {
    const seo = (p.seo ?? {}) as { title?: string | null; description?: string | null };
    return {
      slug: p.slug,
      title: p.title,
      kind: p.kind === "legal" ? "legal" : "content",
      bodyHtml: p.body_html ?? "",
      seoTitle: seo.title || null,
      seoDescription: seo.description || null,
      updatedAt: p.updated_at,
    };
  });
}

export async function getPage(slug: string, kind: PageKind): Promise<ContentPage | null> {
  return (await getPages()).find((p) => p.slug === slug && p.kind === kind) ?? null;
}

export async function getFaq(): Promise<FaqItem[]> {
  "use cache";
  cacheTag("faq");
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("faq")
    .select("id, category, question, answer_html")
    .order("position");
  if (error) throw new Error(`Lecture de la FAQ impossible : ${error.message}`);
  return data.map((f) => ({
    id: f.id,
    category: f.category?.trim() || "Questions générales",
    question: f.question,
    answerHtml: f.answer_html ?? "",
  }));
}
