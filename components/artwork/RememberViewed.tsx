"use client";

import { useEffect } from "react";
import { rememberViewed } from "@/lib/catalog/local-lists";

/** Ajoute l'œuvre affichée à l'historique « Les œuvres consultées » (10.2). */
export function RememberViewed({ slug }: { slug: string }) {
  useEffect(() => {
    rememberViewed(slug);
  }, [slug]);
  return null;
}
