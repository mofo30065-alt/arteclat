"use client";

import { usePathname } from "next/navigation";
import { IconWhatsApp } from "@/components/ui/icons";

/**
 * Bouton WhatsApp flottant (spec 13.4) : bas droite, masqué sur le checkout
 * (présent sur la confirmation). N'apparaît que si un numéro est renseigné dans les réglages.
 */
export function WhatsAppButton({ href }: { href: string | null }) {
  const pathname = usePathname();
  if (!href) return null;
  if (pathname === "/commande" || pathname.startsWith("/admin")) return null;

  return (
    <a
      data-print-hide
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Nous écrire sur WhatsApp (nouvelle fenêtre)"
      className="whatsapp-float fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-full bg-[#25d366] text-white shadow-[0_6px_20px_rgb(0_0_0/0.18)] transition-transform duration-300 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text motion-reduce:transition-none"
    >
      <IconWhatsApp />
    </a>
  );
}
