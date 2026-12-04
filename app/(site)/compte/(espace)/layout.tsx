import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutCustomer } from "@/app/(site)/compte/actions";
import { getCustomer } from "@/lib/auth";

// Contrôle de la session avant tout rendu (redirection vers la connexion).
export const instant = false;

export const metadata: Metadata = {
  title: "Mon espace",
  robots: { index: false, follow: false },
};

const NAV = [
  { href: "/compte", label: "Tableau de bord" },
  { href: "/compte/commandes", label: "Mes commandes" },
  { href: "/compte/collection", label: "Ma collection" },
  { href: "/favoris", label: "Mes favoris" },
  { href: "/compte/artistes", label: "Artistes suivis" },
  { href: "/compte/informations", label: "Mes informations" },
  { href: "/compte/coordonnees-bancaires", label: "Coordonnées bancaires d'Art Éclat" },
] as const;

/** Espace client (spec 15) : réservé au client connecté. */
export default async function AccountLayout({ children }: LayoutProps<"/compte">) {
  const customer = await getCustomer();
  if (!customer) redirect("/compte/connexion");

  return (
    <div className="mx-auto grid w-full max-w-[1200px] gap-10 px-4 py-10 sm:px-8 md:grid-cols-[240px_1fr] md:py-14">
      <aside className="space-y-4">
        <p className="text-[13px] text-text-muted">
          Connecté(e) : <span className="break-all text-text">{customer.email}</span>
        </p>
        <nav aria-label="Mon espace">
          <ul className="space-y-1 text-[15px]">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="block rounded-[4px] px-2 py-2 hover:bg-bg">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <form action={signOutCustomer}>
          <button type="submit" className="px-2 text-[14px] underline underline-offset-4">
            Se déconnecter
          </button>
        </form>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
