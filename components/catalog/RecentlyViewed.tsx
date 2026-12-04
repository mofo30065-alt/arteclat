"use client";

import { LocalCardList } from "./LocalCardList";

/** Section « Œuvres récemment consultées » (9.2, 8), masquée tant qu'il n'y a pas d'historique. */
export function RecentlyViewed({
  exclude,
  title = "Œuvres récemment consultées",
}: {
  exclude?: string;
  title?: string;
}) {
  return (
    <LocalCardList
      list="recent"
      exclude={exclude}
      max={8}
      frame={(cards) => (
        <section
          aria-labelledby="recemment-vus"
          className="mx-auto w-full max-w-[1600px] border-t border-border px-4 py-16 sm:px-8 xl:px-12"
        >
          <h2
            id="recemment-vus"
            className="mb-10 text-center font-heading text-[20px] uppercase tracking-[0.06em]"
          >
            {title}
          </h2>
          {cards}
        </section>
      )}
    />
  );
}
