"use client";

import { openCookiePreferences } from "@/lib/consent";

/** Lien permanent « Gérer mes cookies » du pied de page (spec 14.5). */
export function ManageCookiesButton({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={openCookiePreferences} className={className}>
      Gérer mes cookies
    </button>
  );
}
