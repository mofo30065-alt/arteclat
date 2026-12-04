"use client";

import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";

type RevealProps = {
  children: ReactNode;
  /** Rang dans une grille : cascade de 80 ms entre éléments, plafonnée à 8 (spec 6.2). */
  index?: number;
  as?: ElementType;
  className?: string;
};

/**
 * Apparition au défilement (spec 6.2) : quand 15 % de l'élément entre dans la fenêtre,
 * opacité 0→1 et Y 24 px→0 en 600 ms ; une seule fois par élément.
 * Les styles sont dans globals.css (`[data-reveal]`) : sans JavaScript, le contenu reste
 * visible (règle `noscript` du layout) ; en mouvement réduit, simple fondu de 150 ms.
 */
export function Reveal({ children, index = 0, as: Tag = "div", className }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.dataset.reveal = "shown";
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset.reveal = "shown";
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const style = { "--reveal-delay": `${Math.min(index, 8) * 80}ms` } as CSSProperties;

  return (
    <Tag ref={ref} data-reveal="hidden" className={className} style={style}>
      {children}
    </Tag>
  );
}
