import type { Metadata } from "next";
import { Instrument_Sans, Nunito } from "next/font/google";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
  display: "swap",
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.siteUrl),
  title: {
    default: "Art Éclat — Galerie d'art contemporain en ligne",
    template: "%s | Art Éclat",
  },
  description:
    "Œuvres originales et éditions limitées d'artistes contemporains, avec certificat d'authenticité. Paiement sécurisé, livraison assurée.",
  // Partage sur les réseaux (20.1) ; les fiches œuvres remplacent l'image par leur photo principale.
  openGraph: {
    type: "website",
    siteName: "Art Éclat",
    locale: "fr_FR",
    images: [{ url: "/brand/png/avatar-reseaux-sociaux-1080.png", width: 1080, height: 1080 }],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${instrumentSans.variable} ${nunito.variable} h-full antialiased`}>
      <head>
        {/* Sans JavaScript, les éléments à apparition progressive restent visibles. */}
        <noscript>
          <style>{"[data-reveal]{opacity:1!important;translate:none!important}"}</style>
        </noscript>
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
