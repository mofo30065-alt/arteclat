import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { buttonBase, buttonVariants } from "@/components/ui/Button";

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "className"> & {
  variant?: keyof typeof buttonVariants;
  className?: string;
  children: ReactNode;
};

/** Lien présenté comme un bouton (mêmes styles et même effet de remplissage, spec 5.4 et 6.6). */
export function ButtonLink({
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={`${buttonBase} ${buttonVariants[variant]} ${className}`} {...props}>
      <span className="relative">{children}</span>
    </Link>
  );
}
