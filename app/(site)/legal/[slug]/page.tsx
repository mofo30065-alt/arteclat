import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ManageCookiesButton } from "@/components/consent/ManageCookiesButton";
import { ContentArticle, RichHtml } from "@/components/content/ContentArticle";
import { getPage, getPages } from "@/lib/content/data";
import { fillTokens, type ContentSettings } from "@/lib/content/tokens";
import { publicEnv } from "@/lib/env";
import { formatDate } from "@/lib/order/transfer";
import { getPublicSettings } from "@/lib/site/data";

/** Pages légales (14.5) : gabarits éditables dans l'admin, à faire valider avant la mise en ligne. */
export async function generateStaticParams() {
  return (await getPages()).filter((p) => p.kind === "legal").map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/legal/[slug]">): Promise<Metadata> {
  const page = await getPage((await params).slug, "legal");
  if (!page) return { title: "Page introuvable", robots: { index: false } };
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription ?? undefined,
    alternates: { canonical: `/legal/${page.slug}` },
  };
}

export default function LegalPage({ params }: PageProps<"/legal/[slug]">) {
  return (
    <Suspense fallback={<div className="skeleton mx-auto my-16 h-96 w-full max-w-[820px]" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<PageProps<"/legal/[slug]">, "params">) {
  const [page, settings] = await Promise.all([
    getPage((await params).slug, "legal"),
    getPublicSettings(),
  ]);
  if (!page) notFound();
  return (
    <ContentArticle
      title={page.title}
      section="Informations légales"
      aside={
        <div className="flex flex-wrap items-center justify-between gap-4 text-[14px] text-text-muted">
          <p>Dernière mise à jour : {formatDate(page.updatedAt)}</p>
          {page.slug === "cookies" && (
            <ManageCookiesButton className="inline-flex h-11 items-center rounded-[6px] border border-text px-5 text-[12px] font-semibold uppercase tracking-[0.1em] text-text" />
          )}
        </div>
      }
    >
      <RichHtml html={fillTokens(page.bodyHtml, settings as ContentSettings, publicEnv.siteUrl)} />
    </ContentArticle>
  );
}
