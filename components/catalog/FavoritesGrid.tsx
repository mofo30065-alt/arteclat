"use client";

import Link from "next/link";
import { LocalCardList } from "./LocalCardList";

/** Grille des favoris (spec 11.3) ; une œuvre vendue reste visible avec le badge « VENDU ». */
export function FavoritesGrid() {
  return (
    <LocalCardList
      list="favorites"
      max={200}
      frame={(cards, count) => (
        <>
          <p className="mb-10 text-center text-text-muted" role="status">
            {count} œuvre{count > 1 ? "s" : ""} mise{count > 1 ? "s" : ""} de côté
          </p>
          {cards}
        </>
      )}
      empty={
        <div className="py-10 text-center">
          <p className="text-text-muted">
            Vous n&apos;avez pas encore d&apos;œuvre en favori. Touchez le cœur d&apos;une œuvre
            pour la retrouver ici.
          </p>
          <Link
            href="/collections/toutes-les-oeuvres"
            className="mt-8 inline-flex h-12 items-center rounded-[6px] bg-btn-bg px-8 text-[13px] font-semibold uppercase tracking-[0.1em] text-btn-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            Découvrir les œuvres
          </Link>
        </div>
      }
    />
  );
}
