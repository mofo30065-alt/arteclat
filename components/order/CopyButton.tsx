"use client";

import { useEffect, useState } from "react";
import { IconCheck, IconCopy } from "@/components/ui/icons";

/**
 * Bouton « Copier » (spec 12.6, 24.6) : copie la valeur brute (IBAN sans espace) et annonce
 * « IBAN copié » aux lecteurs d'écran.
 */
export function CopyButton({
  value,
  label,
  done,
}: {
  value: string;
  /** Nom accessible : « Copier l'IBAN » */
  label: string;
  /** Message de confirmation : « IBAN copié » */
  done: string;
}) {
  const [state, setState] = useState<"idle" | "ok" | "error">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(t);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("ok");
    } catch {
      setState("error");
    }
  }

  return (
    <span className="inline-flex items-center gap-2 print:hidden">
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-border bg-bg-alt px-3 text-[13px] font-semibold hover:border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      >
        {state === "ok" ? <IconCheck size={16} /> : <IconCopy size={16} />}
        {state === "ok" ? "Copié" : "Copier"}
      </button>
      <span role="status" className="sr-only">
        {state === "ok"
          ? done
          : state === "error"
            ? "Copie impossible : sélectionnez le texte."
            : ""}
      </span>
    </span>
  );
}

export function PrintButton({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      Imprimer
    </button>
  );
}
