import type { HeaderMenu, MenuVisual } from "@/lib/site/types";

/** Menu d'en-tête prêt pour l'affichage : URL d'image calculée côté serveur. */
export type ResolvedHeaderMenu = Omit<HeaderMenu, "visuals"> & {
  visuals: (MenuVisual & { imageUrl: string | null })[];
};
