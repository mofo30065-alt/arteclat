"use client";

import { useId, useState } from "react";
import { setCartNote, useCartNote } from "@/lib/cart/store";

/** « Ajouter une note » (spec 12.3) : message joint à la commande, gardé avec le panier. */
export function CartNote() {
  const note = useCartNote();
  const [open, setOpen] = useState(false);
  const id = useId();
  const shown = open || note.length > 0;

  if (!shown) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-[13px] underline underline-offset-4 hover:text-text-muted"
      >
        Ajouter une note
      </button>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[13px] font-semibold">
        Note pour votre commande (facultatif)
      </label>
      <textarea
        id={id}
        value={note}
        onChange={(e) => setCartNote(e.target.value)}
        maxLength={1000}
        rows={3}
        autoFocus={open && !note}
        placeholder="Un message pour l'emballage, une précision sur la livraison…"
        className="w-full rounded-[6px] border border-border bg-bg-alt p-3 text-[14px]"
      />
    </div>
  );
}
