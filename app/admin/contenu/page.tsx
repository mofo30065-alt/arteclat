import Link from "next/link";
import { AdminTitle } from "@/components/admin/fields";

/** Contenu du site (spec 16.6). */
export default function AdminContentPage() {
  const items = [
    {
      href: "/admin/contenu/accueil",
      title: "Accueil",
      text: "Sections : ordre, activation, textes et visuels.",
    },
    {
      href: "/admin/contenu/menus",
      title: "Menus",
      text: "Méga-menus de l'en-tête et colonnes du pied de page.",
    },
    {
      href: "/admin/contenu/pages",
      title: "Pages",
      text: "Pages de contenu et pages légales, avec historique.",
    },
    { href: "/admin/contenu/faq", title: "FAQ", text: "Questions fréquentes, par thème." },
    {
      href: "/admin/parametres#annonces",
      title: "Bandeau d'annonce",
      text: "Messages qui défilent en haut du site.",
    },
  ];
  return (
    <section className="max-w-4xl space-y-6">
      <AdminTitle>Contenu du site</AdminTitle>
      <ul className="grid gap-4 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              className="block h-full rounded-[6px] border border-border bg-white p-5 hover:border-text"
            >
              <span className="block font-heading text-[15px] uppercase tracking-[0.06em]">
                {i.title}
              </span>
              <span className="text-[14px] text-text-muted">{i.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
