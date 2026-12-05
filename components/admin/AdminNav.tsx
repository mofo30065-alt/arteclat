"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/bif", label: "Tableau de bord" },
  { href: "/bif/commandes", label: "Commandes" },
  { href: "/bif/commandes/releve", label: "Relevé" },
  { href: "/bif/oeuvres", label: "Œuvres" },
  { href: "/bif/artistes", label: "Artistes" },
  { href: "/bif/collections", label: "Collections" },
  { href: "/bif/contenu", label: "Contenu" },
  { href: "/bif/clients", label: "Clients" },
  { href: "/bif/newsletter", label: "Newsletter" },
  { href: "/bif/parametres", label: "Paramètres" },
  { href: "/bif/journal", label: "Journal" },
];

/** Navigation de l'administration : le lien de la section ouverte est marqué. */
export function AdminNav() {
  const pathname = usePathname();
  // Lien actif : le plus long préfixe correspondant (« Relevé » plutôt que « Commandes »).
  const active = LINKS.filter(
    (l) => pathname === l.href || (l.href !== "/bif" && pathname.startsWith(`${l.href}/`)),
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
