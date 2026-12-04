"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconClose } from "@/components/ui/icons";

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  /** Côté d'ouverture (spec 6.10) : droite pour panier et filtres, gauche pour le menu, haut pour la recherche. */
  side: "left" | "right" | "top";
  /** Nom accessible du tiroir. */
  label: string;
  /** Affiche la croix de fermeture en haut à droite (sinon, la mettre dans `children`). */
  closeButton?: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * Tiroir générique (spec 6.10) bâti sur `<dialog>` modal : le navigateur rend le reste de la
 * page inerte (focus piégé), ferme sur Échap et rend le focus à l'élément d'origine.
 * Animation (translation 100 % → 0 en 350 ms, voile noir 40 %) et blocage du défilement :
 * classes `.drawer` dans globals.css.
 */
export function Drawer({
  open,
  onClose,
  side,
  label,
  closeButton = true,
  className = "",
  children,
}: DrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      data-side={side}
      className={`drawer ${className}`}
      onCancel={(e) => {
        // Échap : on laisse l'état React piloter la fermeture.
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (open) onClose();
      }}
      onClick={(e) => {
        // Clic sur le voile (hors du contenu) : fermeture.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-body">
        {closeButton && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute right-3 top-3 z-10 grid size-11 place-items-center rounded-full hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            <IconClose />
          </button>
        )}
        {children}
      </div>
    </dialog>
  );
}
