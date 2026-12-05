import Link from "next/link";
import { cacheLife } from "next/cache";
import type { ReactNode } from "react";
import { ManageCookiesButton } from "@/components/consent/ManageCookiesButton";
import { Reveal } from "@/components/motion/Reveal";
import {
  IconChat,
  IconFacebook,
  IconInstagram,
  IconLock,
  IconReturn,
  IconTruck,
} from "@/components/ui/icons";
import { annuaireUrl, siretDigits } from "@/lib/content/tokens";
import { getMenus, getPublicSettings } from "@/lib/site/data";
import { whatsappHref } from "@/lib/site/whatsapp";
import { NewsletterForm } from "./footer/NewsletterForm";

async function currentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

/** Pied de page (spec 7.6) : réassurance, newsletter, colonnes de liens éditables, ligne basse. */
export async function SiteFooter() {
  const [{ footer }, settings, year] = await Promise.all([
    getMenus(),
    getPublicSettings(),
    currentYear(),
  ]);
  const whatsapp = whatsappHref(settings.contact);

  const reassurance: { icon: ReactNode; title: string; text: ReactNode }[] = [
    {
      icon: <IconTruck size={28} />,
      title: "Livraison assurée",
      text: "Emballage adapté aux œuvres, transport assuré.",
    },
    {
      // Le moyen de paiement n'est détaillé qu'au panier et au checkout (D34).
      icon: <IconLock size={28} />,
      title: "Paiement sécurisé",
      text: "Votre œuvre est réservée à votre nom dès la commande.",
    },
    {
      icon: <IconReturn size={28} />,
      title: `${settings.shop.withdrawal_days} jours pour changer d'avis`,
      text: "Droit de rétractation en ligne en 2 clics.",
    },
    {
      icon: <IconChat size={28} />,
      title: "Conseils d'experts",
      text: whatsapp ? (
        <>
          Une question ?{" "}
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="underline">
            Écrivez-nous sur WhatsApp
          </a>
          .
        </>
      ) : (
        <>
          Une question ?{" "}
          <Link href="/contact" className="underline">
            Écrivez-nous
          </Link>
          .
        </>
      ),
    },
  ];

  const socials = [
    { href: settings.social.instagram, label: "Instagram", icon: <IconInstagram size={20} /> },
    { href: settings.social.facebook, label: "Facebook", icon: <IconFacebook size={20} /> },
  ].filter((s): s is typeof s & { href: string } => !!s.href);

  return (
    <footer className="site-footer mt-auto">
      <section aria-label="Nos engagements" className="bg-bg py-14">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 sm:px-8 lg:grid-cols-4">
          {reassurance.map((item, i) => (
            <Reveal
              as="li"
              key={item.title}
              index={i}
              className="flex flex-col items-center text-center"
            >
              <span className="mb-4 text-text">{item.icon}</span>
              <p className="mb-1 text-[12px] uppercase tracking-[0.1em]">{item.title}</p>
              <p className="max-w-60 text-[14px] text-text-muted">{item.text}</p>
            </Reveal>
          ))}
        </ul>
      </section>

      <div className="border-t border-border bg-bg-alt">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
          <section aria-labelledby="footer-newsletter">
            <h2 id="footer-newsletter" className="mb-4 text-[12px] uppercase tracking-[0.1em]">
              Newsletter
            </h2>
            <p className="mb-4 max-w-xs text-[14px] text-text-muted">
              Nouvelles œuvres, artistes à découvrir et sélections : une lettre de temps en temps,
              jamais plus.
            </p>
            <NewsletterForm />
          </section>

          {footer.map((col) => (
            <nav key={col.label} aria-label={col.label}>
              <h2 className="mb-4 text-[12px] uppercase tracking-[0.1em]">{col.label}</h2>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link
                      href={link.href}
                      className="text-[14px] text-text-muted hover:text-text hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                {col.links.some((l) => l.href === "/legal/cookies") && (
                  <li>
                    <ManageCookiesButton className="text-[14px] text-text-muted hover:text-text hover:underline" />
                  </li>
                )}
              </ul>
            </nav>
          ))}
        </div>

        <div className="border-t border-border">
          <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-6 text-[13px] text-text-muted sm:flex-row sm:justify-between sm:px-8">
            <p>© {year} Art Éclat</p>
            {/* Identité vérifiable, version courte (13.1). */}
            <p className="text-center">
              {settings.company.legal_name}
              {settings.company.siret ? ` · SIRET ${settings.company.siret}` : ""}
              {siretDigits(settings.company.siret) && (
                <>
                  {" · "}
                  <a
                    href={annuaireUrl(settings.company.siret)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-text"
                  >
                    Vérifier notre entreprise
                  </a>
                </>
              )}
            </p>
            {/* Obligation 14.3 : le lien reste présent même si le menu du pied de page change. */}
            {!footer.some((c) => c.links.some((l) => l.href === "/renoncer-au-contrat")) && (
              <Link href="/renoncer-au-contrat" className="hover:text-text hover:underline">
                Renoncer au contrat ici
              </Link>
            )}
            <p className="flex items-center gap-2">
              <IconLock size={16} />
              Paiement sécurisé
            </p>
            {socials.length > 0 && (
              <ul className="flex gap-2">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Art Éclat sur ${s.label}`}
                      className="grid size-10 place-items-center rounded-full hover:bg-bg"
                    >
                      {s.icon}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
