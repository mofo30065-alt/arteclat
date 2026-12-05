/**
 * Données structurées (20.1) : `Organization`, `WebSite` + `SearchAction`, `BreadcrumbList`,
 * `Person`. Module pur (testé). Sérialisation : `jsonLdString` (lib/catalog/artwork-content).
 */
import type { PublicSettings } from "@/lib/site/types";

const isSet = (v: string | null | undefined): v is string => !!v && !v.trim().startsWith("[");

export function organizationJsonLd(s: PublicSettings, siteUrl: string) {
  const base = siteUrl.replace(/\/$/, "");
  const c = s.company;
  const sameAs = [s.social.instagram, s.social.facebook].filter(isSet);
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${base}/#organisation`,
    name: "Art Éclat",
    // Raison sociale, SIRET, adresse : seulement une fois renseignés (pas de valeur fictive).
    legalName: isSet(c.legal_name) ? c.legal_name : undefined,
    url: `${base}/`,
    logo: `${base}/brand/png/logo-vertical-noir-2000.png`,
    email: isSet(c.email) ? c.email : undefined,
    telephone: isSet(c.phone) ? c.phone : undefined,
    address: isSet(c.address) ? c.address : undefined,
    identifier: isSet(c.siret)
      ? { "@type": "PropertyValue", name: "SIRET", value: c.siret }
      : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
  };
}

export function websiteJsonLd(siteUrl: string) {
  const base = siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${base}/#site`,
    name: "Art Éclat",
    url: `${base}/`,
    inLanguage: "fr-FR",
    publisher: { "@id": `${base}/#organisation` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${base}/recherche?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/** Fil d'Ariane : le dernier élément (page courante) peut ne pas avoir d'adresse. */
export function breadcrumbJsonLd(siteUrl: string, items: { name: string; href?: string }[]) {
  const base = siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.href ? `${base}${item.href}` : undefined,
    })),
  };
}

export function personJsonLd(
  siteUrl: string,
  artist: { name: string; href: string; image?: string | null; description?: string | null },
) {
  const base = siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: artist.name,
    url: `${base}${artist.href}`,
    image: artist.image ?? undefined,
    description: artist.description || undefined,
    jobTitle: "Artiste",
  };
}
