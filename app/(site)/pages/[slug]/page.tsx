import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentArticle, RichHtml } from "@/components/content/ContentArticle";
import { getPage, getPages } from "@/lib/content/data";
import { fillTokens, type ContentSettings } from "@/lib/content/tokens";
import { publicEnv } from "@/lib/env";
import { getPublicSettings } from "@/lib/site/data";

/** Pages de contenu éditables dans l'admin (11.5) : qui sommes-nous, paiement, livraison… */
export async function generateStaticParams() {
  return (await getPages()).filter((p) => p.kind === "content").map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const page = await getPage((await params).slug, "content");
  if (!page) return { title: "Page introuvable", robots: { index: false } };
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription ?? undefined,
    alternates: { canonical: `/pages/${page.slug}` },
  };
}

export default function ContentPage({ params }: PageProps<"/pages/[slug]">) {
  return (
    <Suspense fallback={<div className="skeleton mx-auto my-16 h-96 w-full max-w-[820px]" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<PageProps<"/pages/[slug]">, "params">) {
  const [page, settings] = await Promise.all([
    getPage((await params).slug, "content"),
    getPublicSettings(),
  ]);
  if (!page) notFound();
  return (
    <ContentArticle title={page.title}>
      <RichHtml html={fillTokens(page.bodyHtml, settings as ContentSettings, publicEnv.siteUrl)} />
    </ContentArticle>
  );
}
