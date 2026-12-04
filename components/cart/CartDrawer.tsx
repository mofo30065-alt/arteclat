"use client";

import Link from "next/link";
import { Drawer } from "@/components/ui/Drawer";

/**
 * Tiroir panier (spec 6.10, 12.3). Phase 3 : structure et état vide ;
 * le contenu (lignes, total, revalidation serveur) arrive en phase 7.
 */
export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Drawer open={open} onClose={onClose} side="right" label="Panier">
      <div className="flex h-full flex-col px-6 pt-6">
        <p className="font-heading text-lg uppercase tracking-[0.06em]">Panier</p>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-24 text-center">
          <p className="text-text-muted">Votre panier est vide.</p>
          <Link
            href="/collections/nouveautes"
            onClick={onClose}
            className="inline-flex h-12 items-center rounded-[6px] bg-btn-bg px-8 text-[13px] font-semibold uppercase tracking-[0.1em] text-btn-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            Découvrir les œuvres
          </Link>
        </div>
      </div>
    </Drawer>
  );
}
