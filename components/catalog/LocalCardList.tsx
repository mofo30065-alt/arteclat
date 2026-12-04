"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ProductCard, type ProductCardData } from "@/components/catalog/ProductCard";
import { Reveal } from "@/components/motion/Reveal";
import { getCardsBySlugs } from "@/lib/catalog/actions";
import { useLocalList } from "@/lib/catalog/local-lists";

type LocalCardListProps = {
  list: "favorites" | "recent";
  /** Œuvre à ne pas montrer (ex. la fiche en cours). */
  exclude?: string;
  max?: number;
  /** Rendu quand la liste contient au moins une œuvre (titre de section…). */
  frame: (cards: ReactNode, count: number) => ReactNode;
  /** Rendu quand la liste est vide (rien par défaut). */
  empty?: ReactNode;
};

/**
 * Grille des œuvres d'une liste gardée dans le navigateur (favoris, récemment consultées).
 * Les slugs viennent du navigateur ; les données (prix, statut) sont relues côté serveur.
 */
export function LocalCardList({
  list,
  exclude,
  max = 48,
  frame,
  empty = null,
}: LocalCardListProps) {
  const slugs = useLocalList(list);
  const wanted = slugs.filter((s) => s !== exclude).slice(0, max);
  const key = wanted.join(",");
  const [result, setResult] = useState<{ key: string; cards: ProductCardData[] } | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    getCardsBySlugs(key.split(",")).then(
      (cards) => !cancelled && setResult({ key, cards }),
      () => !cancelled && setResult({ key, cards: [] }),
    );
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (!key) return empty;
  // Tant que la nouvelle liste charge, on garde les cartes encore présentes.
  const cards = (result?.cards ?? []).filter((c) => wanted.includes(c.slug));
  if (!cards.length) return result?.key === key ? empty : null;

  return frame(
    <ul className="collection-grid gap-x-4 gap-y-10 md:gap-x-8">
      {cards.map((card, i) => (
        <Reveal as="li" key={card.slug} index={i % 8}>
          <ProductCard data={card} />
        </Reveal>
      ))}
    </ul>,
    cards.length,
  );
}
