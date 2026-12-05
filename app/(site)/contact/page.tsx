import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactForm } from "@/components/content/ContactForm";
import { ContentArticle } from "@/components/content/ContentArticle";
import { ORDER_NUMBER } from "@/lib/order/token";
import { getPublicSettings } from "@/lib/site/data";
import { whatsappHref } from "@/lib/site/whatsapp";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Une question sur une œuvre, une commande ou une livraison ? Écrivez à Art Éclat : réponse sous 24 h ouvrées.",
  alternates: { canonical: "/contact" },
};

const isSet = (v: string | null | undefined) => !!v && !v.startsWith("[");

/** Contact (11.5) : formulaire, WhatsApp, e-mail, téléphone et engagement de réponse (13.4). */
export default function ContactPage(props: PageProps<"/contact">) {
  return (
    <ContentArticle title="Contact">
      <div className="grid gap-12 md:grid-cols-[1fr_260px]">
        <Suspense fallback={<div className="skeleton h-[560px] w-full" />}>
          <Form {...props} />
        </Suspense>
        <Suspense>
          <Details />
        </Suspense>
      </div>
    </ContentArticle>
  );
}

async function Form({ searchParams }: PageProps<"/contact">) {
  const raw = (await searchParams).commande;
  const order =
    typeof raw === "string" && ORDER_NUMBER.test(raw.toUpperCase()) ? raw.toUpperCase() : "";
  return (
    <ContactForm
      turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null}
      defaultOrder={order}
    />
  );
}

async function Details() {
  const s = await getPublicSettings();
  const whatsapp = whatsappHref(s.contact);
  const c = s.company;
  return (
    <aside className="space-y-6 text-[15px]">
      <p className="rounded-[6px] bg-bg-alt p-4 font-semibold">{c.response_hours}</p>
      {whatsapp && (
        <div>
          <h2 className="mb-1 text-[12px] uppercase tracking-[0.1em]">WhatsApp</h2>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="underline">
            Écrivez-nous sur WhatsApp
          </a>
        </div>
      )}
      <div>
        <h2 className="mb-1 text-[12px] uppercase tracking-[0.1em]">E-mail</h2>
        {isSet(c.email) ? (
          <a href={`mailto:${c.email}`} className="break-all underline">
            {c.email}
          </a>
        ) : (
          <p>{c.email}</p>
        )}
      </div>
      <div>
        <h2 className="mb-1 text-[12px] uppercase tracking-[0.1em]">Téléphone</h2>
        {isSet(c.phone) ? (
          <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="underline">
            {c.phone}
          </a>
        ) : (
          <p>{c.phone}</p>
        )}
      </div>
      {c.address && (
        <div>
          <h2 className="mb-1 text-[12px] uppercase tracking-[0.1em]">Adresse</h2>
          <p>
            {c.legal_name}
            <br />
            {c.address}
          </p>
        </div>
      )}
    </aside>
  );
}
