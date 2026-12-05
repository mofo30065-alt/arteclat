"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/commandes", label: "Commandes" },
  { href: "/admin/commandes/releve", label: "Relevé" },
  { href: "/admin/oeuvres", label: "Œuvres" },
  { href: "/admin/artistes", label: "Artistes" },
  { href: "/admin/collections", label: "Collections" },
  { href: "/admin/contenu", label: "Contenu" },
  { href: "/admin/clients", label: "Clients" },
  { href: "/admin/newsletter", label: "Newsletter" },
  { href: "/admin/parametres", label: "Paramètres" },
  { href: "/admin/journal", label: "Journal" },
];

/** Navigation de l'administration : le lien de la section ouverte est marqué. */
export function AdminNav() {
  const pathname = usePathname();
  // Lien actif : le plus long préfixe correspondant (« Relevé » plutôt que « Commandes »).
  const active = LINKS.filter(
    (l) => pathname === l.href || (l.href !== "/admin" && pathname.startsWith(`${l.href}/`)),
  ).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label="Administration" className="border-b border-border bg-white px-6">
      <ul className="flex gap-1 overflow-x-auto text-[13px]">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={active === l.href ? "page" : undefined}
              className={`inline-block whitespace-nowrap border-b-2 px-3 py-3 ${
                active === l.href
                  ? "border-text font-semibold"
                  : "border-transparent text-text-muted hover:text-text"
              }`}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
