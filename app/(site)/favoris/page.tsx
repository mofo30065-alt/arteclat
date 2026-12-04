import type { Metadata } from "next";
import { FavoritesGrid } from "@/components/catalog/FavoritesGrid";

export const metadata: Metadata = {
  title: "Mes favoris",
  robots: { index: false, follow: true },
};

/**
 * Favoris (spec 11.3). Gardés dans le navigateur du visiteur ; synchronisés avec la table
 * `wishlists` une fois connecté (espace client, phase 8).
 */
export default function FavoritesPage() {
  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-12 sm:px-8 xl:px-12">
      <h1 className="mb-3 text-center font-heading text-[22px] uppercase tracking-[0.06em] md:text-[26px]">
        Mes favoris
      </h1>
      <FavoritesGrid />
    </div>
  );
}
