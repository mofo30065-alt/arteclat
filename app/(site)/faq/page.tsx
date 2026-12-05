import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContentArticle } from "@/components/content/ContentArticle";
import { FaqBrowser, type FaqGroup } from "@/components/content/FaqBrowser";
import { jsonLdString } from "@/lib/catalog/artwork-content";
import { getFaq } from "@/lib/content/data";
import { fillTokens, htmlToText, type ContentSettings } from "@/lib/content/tokens";
import { publicEnv } from "@/lib/env";
import { getPublicSettings } from "@/lib/site/data";

export const metadata: Metadata = {
  title: "Questions fréquentes",
  description:
    "Paiement, réservation, livraison, authenticité, rétractation : les réponses à vos questions sur l'achat d'une œuvre chez Art Éclat.",
  alternates: { canonical: "/faq" },
};

/** FAQ (11.5) : accordéons par thème, recherche, données structurées `FAQPage` (20.1). */
export default function FaqPage() {
  return (
    <ContentArticle
      title="Questions fréquentes"
      aside={
        <p className="text-[15px]">
          Vous ne trouvez pas votre réponse ?{" "}
          <Link href="/contact" className="underline underline-offset-4">
            Contactez-nous
          </Link>
          .
        </p>
      }
    >
      <Suspense fallback={<div className="skeleton h-96 w-full" />}>
        <Faq />
      </Suspense>
    </ContentArticle>
  );
}

async function Faq() {
  const [faq, settings] = await Promise.all([getFaq(), getPublicSettings()]);
  const groups: FaqGroup[] = [];
  for (const f of faq) {
    const answerHtml = fillTokens(f.answerHtml, settings as ContentSettings, publicEnv.siteUrl);
    const item = { id: f.id, question: f.question, answerHtml, text: htmlToText(answerHtml) };
    const group = groups.find((g) => g.category === f.category);
    if (group) group.items.push(item);
    else groups.push({ category: f.category, items: [item] });
  }
  if (!groups.length) {
    return <p>Les questions fréquentes arrivent bientôt. Écrivez-nous en attendant.</p>;
  }
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: groups.flatMap((g) =>
      g.items.map((i) => ({
        "@type": "Question",
        name: i.question,
        acceptedAnswer: { "@type": "Answer", text: i.text },
      })),
    ),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }}
      />
      <FaqBrowser groups={groups} />
    </>
  );
}
