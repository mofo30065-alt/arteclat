"use client";

import { useId, useState, type ReactNode } from "react";

type AccordionItemProps = { title: string; children: ReactNode; defaultOpen?: boolean };

/**
 * Élément d'accordéon (spec 5.4, 6.12) : titre gras à gauche, « + » qui pivote de 45°,
 * hauteur animée en 250 ms (grid-template-rows), séparateur fin. Utilisable au clavier.
 */
export function AccordionItem({ title, children, defaultOpen = false }: AccordionItemProps) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();

  return (
    <div className="border-b border-border">
      <h3>
        <button
          type="button"
          id={`${id}-button`}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between py-4 text-left text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          {title}
          <span
            aria-hidden="true"
            className={`ml-4 text-xl leading-none transition-transform duration-250 motion-reduce:transition-none ${
              open ? "rotate-45" : ""
            }`}
          >
            +
          </span>
        </button>
      </h3>
      <div
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-button`}
        className={`grid transition-[grid-template-rows] duration-250 ease-out motion-reduce:transition-none ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
        inert={!open}
      >
        <div className="overflow-hidden">
          <div className="pb-4 text-[15px] text-text-muted">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Accordion({ children }: { children: ReactNode }) {
  return <div className="border-t border-border">{children}</div>;
}
