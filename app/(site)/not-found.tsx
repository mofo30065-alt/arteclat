import type { Metadata } from "next";
import { NotFoundContent } from "@/components/layout/NotFoundContent";

export const metadata: Metadata = { title: "Page introuvable" };

/** 404 des pages du site (œuvre ou collection inconnue) : avec l'en-tête et le pied de page. */
export default function SiteNotFound() {
  return <NotFoundContent />;
}
