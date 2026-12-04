import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "outline" | "light";

export const buttonBase =
  "relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden rounded-[6px] px-8 " +
  "transition-colors duration-300 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text " +
  "disabled:cursor-not-allowed disabled:opacity-50 " +
  // Effet de remplissage (spec 6.6) : un voile balaie le bouton de gauche à droite au survol.
  "before:absolute before:inset-0 before:-translate-x-full before:transition-transform before:duration-300 " +
  "hover:before:translate-x-0 enabled:hover:before:translate-x-0 motion-reduce:before:transition-none";

// Typographie par variante (et non dans la base) : deux classes de même propriété en conflit
// donneraient un résultat dépendant de l'ordre du CSS généré.
const label = "text-[13px] font-semibold uppercase tracking-[0.1em]";

export const buttonVariants: Record<Variant, string> = {
  primary: `${label} bg-btn-bg text-btn-text before:bg-white/12`,
  secondary: "bg-btn-secondary-bg text-text text-[15px] before:bg-black/5",
  outline: `${label} border border-text bg-transparent text-text before:bg-black/5`,
  // Bouton blanc posé sur une image ou un fond sombre (carrousel, arguments).
  light: `${label} bg-bg-alt text-text before:bg-black/6`,
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  fullWidth?: boolean;
  children: ReactNode;
};

export function Button({
  variant = "primary",
  fullWidth = false,
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${buttonBase} ${buttonVariants[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      <span className="relative">{children}</span>
    </button>
  );
}
