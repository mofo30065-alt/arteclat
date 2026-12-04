"use client";

import { IconHeart } from "@/components/ui/icons";
import { toggleFavorite, useLocalList } from "@/lib/catalog/local-lists";

/**
 * Bouton favori de la carte œuvre (spec 5.4, 9.4) : cercle blanc 36 px, cœur noir,
 * posé en bas à gauche de l'image. Bouton séparé du lien de la carte.
 */
export function FavoriteButton({ slug, title }: { slug: string; title: string }) {
  const favorites = useLocalList("favorites");
  const active = favorites.includes(slug);

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={
        active ? `Retirer « ${title} » de mes favoris` : `Ajouter « ${title} » à mes favoris`
      }
      onClick={() => toggleFavorite(slug)}
      className="grid size-9 place-items-center rounded-full bg-bg-alt text-text shadow-sm transition-transform duration-200 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text motion-reduce:transition-none"
    >
      <IconHeart size={18} fill={active ? "currentColor" : "none"} />
    </button>
  );
}
