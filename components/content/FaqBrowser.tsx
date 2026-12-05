"use client";

import { useDeferredValue, useId, useState } from "react";
import { Accordion, AccordionItem } from "@/components/ui/Accordion";

export type FaqGroup = {
  category: string;
  items: { id: string; question: string; answerHtml: string; text: string }[];
};

const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** FAQ par thème avec recherche (11.5). Sans JavaScript, toutes les questions restent lisibles. */
export function FaqBrowser({ groups }: { groups: FaqGroup[] }) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const inputId = useId();
  const words = normalize(deferred).split(/\s+/).filter(Boolean);

  const visible = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => {
        if (!words.length) return true;
        const hay = normalize(`${i.question} ${i.text} ${g.category}`);
        return words.every((w) => hay.includes(w));
      }),
    }))
    .filter((g) => g.items.length > 0);
  const count = visible.reduce((n, g) => n + g.items.length, 0);

  return (
    <div>
      <label htmlFor={inputId} className="mb-2 block text-[13px] uppercase tracking-[0.08em]">
        Rechercher une question
      </label>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Livraison, certificat, rétractation…"
        className="h-12 w-full rounded-[6px] border border-border bg-white px-4 text-[16px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      />
      <p aria-live="polite" className="mt-2 text-[13px] text-text-muted">
        {words.length
          ? count
            ? `${count} question${count > 1 ? "s" : ""} trouvée${count > 1 ? "s" : ""}`
            : "Aucune question ne correspond. Écrivez-nous : nous vous répondons."
          : ""}
      </p>

      {!words.length && groups.length > 1 && (
        <nav aria-label="Thèmes" className="mt-6">
          <ul className="flex flex-wrap gap-2">
            {groups.map((g, i) => (
              <li key={g.category}>
                <a
                  href={`#theme-${i}`}
                  className="inline-flex h-10 items-center rounded-full border border-border px-4 text-[13px] hover:border-text"
                >
                  {g.category}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {visible.map((g) => {
        const index = groups.findIndex((x) => x.category === g.category);
        return (
          <section key={g.category} id={`theme-${index}`} className="mt-10 scroll-mt-28">
            <h2 className="mb-3 font-heading text-[17px] uppercase tracking-[0.06em]">
              {g.category}
            </h2>
            <Accordion>
              {g.items.map((i) => (
                <AccordionItem key={i.id} title={i.question} defaultOpen={words.length > 0}>
                  <div
                    className="rich-text content-text"
                    dangerouslySetInnerHTML={{ __html: i.answerHtml }}
                  />
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        );
      })}
    </div>
  );
}
