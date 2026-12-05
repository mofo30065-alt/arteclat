import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleTags } from "@/components/analytics/GoogleTags";
import { CookieBanner } from "@/components/consent/CookieBanner";
import {
  applyConsent,
  captureClickIds,
  CLICK_ID_COOKIE,
  GTAG_SRC,
  storeClickIds,
  track,
} from "@/lib/analytics/gtag";
import { tagIds } from "@/lib/analytics/ids";
import { marketingFromCookies } from "@/lib/analytics/marketing";
import { saveConsent } from "@/lib/consent";
import { contactSchema } from "@/lib/contact/schema";
import {
  annuaireUrl,
  fillTokens,
  frenchSpacingHtml,
  htmlToText,
  type ContentSettings,
} from "@/lib/content/tokens";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { buildSitemap, NOINDEX_PATHS } from "@/lib/seo/sitemap";

const NBSP = " ";

function settings(over: Partial<ContentSettings["company"]> = {}): ContentSettings {
  return {
    announcements: [],
    shop: {
      reservation_days: 7,
      shipping_cents: 6000,
      shipping_delay_label: "3 à 5 jours ouvrés",
      withdrawal_days: 14,
      transparent_header: false,
      terms_version: "t",
      vat_mention: null,
      return_costs_paid_by: null,
    },
    bank: { account_holder: "", iban: "", bic: "", bank_name: "" },
    contact: { whatsapp_number: null, whatsapp_default_message: null },
    company: {
      legal_name: "Art Éclat SAS",
      email: "[À COMPLÉTER : e-mail de contact]",
      phone: "[À COMPLÉTER : téléphone]",
      response_hours: "Réponse sous 24 h ouvrées",
      siret: "[À COMPLÉTER : SIRET]",
      ...over,
    },
    social: { instagram: null, facebook: null },
    tracking: { ga4_measurement_id: null, google_ads_id: null },
    legal: { mediator_name: "Médiateur X" },
  };
}

// ---------------------------------------------------------------------------
// Pages de contenu : repères {{…}} et typographie
// ---------------------------------------------------------------------------

describe("fillTokens", () => {
  it("remplace les repères par les paramètres, en échappant les valeurs", () => {
    const html = fillTokens(
      "<p>{{raison_sociale}} réserve {{reservation_jours}} jours, livraison {{livraison_forfait}}.</p>",
      settings({ legal_name: "A & B <SAS>" }),
      "https://art-eclat.fr",
    );
    expect(html).toContain("A &amp; B &lt;SAS&gt;");
    expect(html).toContain("7 jours");
    expect(html).toMatch(/60\s€/u);
  });

  it("n'affiche pas les informations volontairement laissées vides et garde les repères inconnus", () => {
    const html = fillTokens("<p>{{siret}} {{hebergeur}} {{inconnu}}</p>", settings(), "");
    expect(html).not.toContain("[À COMPLÉTER");
    expect(html).not.toContain("hébergeur");
    expect(html).toContain("{{inconnu}}");
  });

  it("frais de retour selon le paramètre des CGV", () => {
    const s = settings();
    s.shop.return_costs_paid_by = "client";
    expect(fillTokens("{{frais_retour}}", s, "")).toContain("à la charge du Client");
  });

  it("affiche la mention de TVA définie sans compléter d'autres données d'entreprise", () => {
    const s = settings({
      legal_name: "Art Éclat",
      legal_form: "",
      capital: "",
      siret: "",
      rcs: "",
      vat_number: "",
      address: "59 Quai Saint Vincent, 96001 Lyon",
      phone: "",
    });
    s.shop.vat_mention = "TVA non applicable, art. 293 B du CGI";
    expect(fillTokens("{{raison_sociale}}", s, "")).toBe("Art Éclat");
    for (const token of ["forme_juridique", "capital", "siret", "rcs", "tva_intra", "telephone"]) {
      expect(fillTokens(`{{${token}}}`, s, "")).toBe("");
    }
    expect(fillTokens("{{adresse}}", s, "")).toBe("59 Quai Saint Vincent, 96001 Lyon");
    expect(fillTokens("{{mention_tva}}", s, "")).toBe("TVA non applicable, art. 293 B du CGI");
  });

  it("lien vers la fiche officielle seulement avec un vrai SIRET", () => {
    expect(annuaireUrl("[À COMPLÉTER : SIRET]")).toBe("https://annuaire-entreprises.data.gouv.fr/");
    expect(annuaireUrl("123 456 789 00012")).toBe(
      "https://annuaire-entreprises.data.gouv.fr/etablissement/12345678900012",
    );
    const html = fillTokens("<p>{{lien_annuaire}}</p>", settings({ siret: "12345678900012" }), "");
    expect(html).toContain(
      'href="https://annuaire-entreprises.data.gouv.fr/etablissement/12345678900012"',
    );
  });

  it("le nom du site est repris sans le protocole", () => {
    expect(fillTokens("{{site}}", settings(), "https://www.art-eclat.fr/")).toBe(
      "www.art-eclat.fr",
    );
  });
});

describe("frenchSpacingHtml", () => {
  it("espace insécable avant « : » et dans les guillemets, balises et entités intactes", () => {
    const out = frenchSpacingHtml(
      '<p><strong>Livraison</strong> : « offerte » &amp; <a href="https://x.fr">lien</a></p>',
    );
    expect(out).toContain(`</strong>${NBSP}:`);
    expect(out).toContain(`«${NBSP}offerte${NBSP}»`);
    expect(out).toContain("&amp;");
    expect(out).toContain('href="https://x.fr"');
  });
});

describe("htmlToText", () => {
  it("donne le texte brut d'une réponse (JSON-LD FAQPage)", () => {
    expect(htmlToText("<p>Oui&nbsp;: <a href='/x'>voir</a></p><ul><li>un</li></ul>")).toBe(
      "Oui : voir un",
    );
  });
});

// ---------------------------------------------------------------------------
// SEO
// ---------------------------------------------------------------------------

describe("buildSitemap", () => {
  const entries = buildSitemap({
    siteUrl: "https://art-eclat.fr/",
    artworks: [
      { slug: "dispo", status: "available", publishedAt: Date.UTC(2026, 0, 1) },
      { slug: "reservee", status: "reserved", publishedAt: Date.UTC(2026, 0, 2) },
      { slug: "vendue", status: "sold", publishedAt: Date.UTC(2026, 0, 3) },
    ],
    collections: ["tableaux", "tableaux"],
    pages: [
      { href: "/pages/livraison", updatedAt: "2026-12-05T10:00:00Z" },
      { href: "/legal/cgv", updatedAt: "2026-12-05T10:00:00Z" },
    ],
  });
  const urls = entries.map((e) => e.url);

  it("contient les œuvres disponibles et réservées, pas les vendues", () => {
    expect(urls).toContain("https://art-eclat.fr/oeuvres/dispo");
    expect(urls).toContain("https://art-eclat.fr/oeuvres/reservee");
    expect(urls).not.toContain("https://art-eclat.fr/oeuvres/vendue");
  });

  it("contient l'accueil, les collections (sans doublon), les artistes et les pages", () => {
    expect(urls).toContain("https://art-eclat.fr/");
    expect(urls.filter((u) => u.endsWith("/collections/tableaux"))).toHaveLength(1);
    expect(urls).toContain("https://art-eclat.fr/artistes");
    expect(urls).toContain("https://art-eclat.fr/pages/livraison");
    expect(urls).toContain("https://art-eclat.fr/legal/cgv");
  });

  it("n'expose aucune page privée", () => {
    expect(urls.some((u) => /\/(panier|commande|compte|admin|recherche)/.test(u))).toBe(false);
  });
});

describe("robots", () => {
  it("exclut panier, commande, compte, admin et recherche", () => {
    for (const p of ["/panier", "/commande", "/compte", "/admin", "/recherche"]) {
      expect(NOINDEX_PATHS).toContain(p);
    }
  });
});

describe("JSON-LD", () => {
  it("Organization : aucune valeur à compléter publiée", () => {
    const org = organizationJsonLd(settings(), "https://art-eclat.fr");
    expect(JSON.stringify(org)).not.toContain("COMPLÉTER");
    expect(org).not.toHaveProperty("legalName");
    expect(org.identifier).toBeUndefined();
    const real = organizationJsonLd(
      settings({ siret: "12345678900012", email: "bonjour@art-eclat.fr" }),
      "https://art-eclat.fr",
    );
    expect(real.identifier).toMatchObject({ value: "12345678900012" });
    expect(real.email).toBe("bonjour@art-eclat.fr");
  });

  it("WebSite : action de recherche vers /recherche?q=", () => {
    expect(websiteJsonLd("https://art-eclat.fr").potentialAction.target.urlTemplate).toBe(
      "https://art-eclat.fr/recherche?q={search_term_string}",
    );
  });
});

// ---------------------------------------------------------------------------
// Mesure : rien avant consentement (14.5, 20.4)
// ---------------------------------------------------------------------------

type TagWindow = Window & { dataLayer?: unknown[]; gtag?: unknown; __aeTagsLoaded?: boolean };
const tagScripts = () => document.querySelectorAll(`script[src^="${GTAG_SRC}"]`);
const IDS = { ga4: "G-TEST1234", ads: "AW-123456789" };

function resetTags() {
  const w = window as TagWindow;
  delete w.dataLayer;
  delete w.gtag;
  delete w.__aeTagsLoaded;
  document.querySelectorAll("script[data-ae-tags]").forEach((s) => s.remove());
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0]!.trim();
    if (name) document.cookie = `${name}=; Max-Age=0; path=/`;
  }
  window.localStorage.clear();
}

describe("balises Google et consentement", () => {
  beforeEach(resetTags);
  afterEach(() => {
    cleanup();
    resetTags();
  });

  it("aucun script ni dataLayer sans consentement ou après « Tout refuser »", () => {
    applyConsent(null, IDS);
    applyConsent({ analytics: false, ads: false }, IDS);
    expect(tagScripts()).toHaveLength(0);
    expect((window as TagWindow).dataLayer).toBeUndefined();
    track("view_item", { x: 1 });
    expect((window as TagWindow).dataLayer).toBeUndefined();
  });

  it("chargé après accord, avec Consent Mode v2 refusé par défaut puis mis à jour", () => {
    applyConsent({ analytics: true, ads: false }, IDS);
    expect(tagScripts()).toHaveLength(1);
    const calls = ((window as TagWindow).dataLayer ?? []).map((a) =>
      Array.from(a as ArrayLike<unknown>),
    );
    expect(calls[0]).toEqual([
      "consent",
      "default",
      expect.objectContaining({
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      }),
    ]);
    expect(calls).toContainEqual([
      "consent",
      "update",
      expect.objectContaining({ analytics_storage: "granted", ad_storage: "denied" }),
    ]);
    // Publicité refusée : pas de configuration Google Ads.
    expect(calls.some((c) => c[0] === "config" && c[1] === IDS.ads)).toBe(false);
  });

  it("un retrait du consentement repasse les signaux à « refusé »", () => {
    applyConsent({ analytics: true, ads: true }, IDS);
    applyConsent({ analytics: false, ads: false }, IDS);
    const calls = ((window as TagWindow).dataLayer ?? []).map((a) =>
      Array.from(a as ArrayLike<unknown>),
    );
    expect(calls.at(-1)).toEqual([
      "consent",
      "update",
      expect.objectContaining({ analytics_storage: "denied", ad_storage: "denied" }),
    ]);
  });

  it("GoogleTags : rien n'est chargé avant le clic sur « Tout accepter »", () => {
    render(<GoogleTags ids={IDS} />);
    expect(tagScripts()).toHaveLength(0);
    act(() => {
      saveConsent({ analytics: true, ads: true });
    });
    expect(tagScripts()).toHaveLength(1);
  });

  it("sans identifiant configuré, aucun chargement même avec accord", () => {
    applyConsent({ analytics: true, ads: true }, { ga4: null, ads: null });
    expect(tagScripts()).toHaveLength(0);
  });

  it("identifiant de clic Google Ads : cookie seulement avec l'accord « publicité »", () => {
    captureClickIds("?gclid=abc-123&utm_source=google");
    storeClickIds({ ads: false });
    expect(document.cookie).not.toContain(CLICK_ID_COOKIE);
    storeClickIds({ ads: true });
    expect(document.cookie).toContain(CLICK_ID_COOKIE);
  });
});

describe("bandeau cookies", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("« Tout refuser » est aussi visible que « Tout accepter »", async () => {
    render(<CookieBanner trackersConfigured />);
    const refuse = await screen.findByRole("button", { name: "Tout refuser" });
    const accept = screen.getByRole("button", { name: "Tout accepter" });
    expect(refuse.className).toBe(accept.className);
  });
});

describe("tagIds", () => {
  it("ignore les identifiants mal formés", () => {
    expect(tagIds({ tracking: { ga4_measurement_id: "UA-1", google_ads_id: "AW-12" } })).toEqual({
      ga4: null,
      ads: null,
    });
    expect(
      tagIds({ tracking: { ga4_measurement_id: "G-ABC123", google_ads_id: "AW-123456789" } }),
    ).toEqual({ ga4: "G-ABC123", ads: "AW-123456789" });
  });
});

describe("marketingFromCookies", () => {
  it("reprend gclid et identifiant client GA4, sinon null", () => {
    const cookies: Record<string, string> = {
      ae_gclid: encodeURIComponent(JSON.stringify({ gclid: "abc", at: "2026-12-05T10:00:00Z" })),
      _ga: "GA1.1.123456789.1700000000",
    };
    expect(marketingFromCookies((n) => cookies[n])).toEqual({
      gclid: "abc",
      clicked_at: "2026-12-05T10:00:00Z",
      ga_client_id: "123456789.1700000000",
    });
    expect(marketingFromCookies(() => undefined)).toBeNull();
    expect(marketingFromCookies((n) => (n === "ae_gclid" ? "%7Bcassé" : undefined))).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Contact
// ---------------------------------------------------------------------------

describe("contactSchema", () => {
  const base = {
    name: "Camille",
    email: "Camille@Exemple.fr",
    phone: "",
    topic: "Une œuvre",
    order_number: "",
    message: "Bonjour, cette œuvre est-elle encadrée ?",
  };

  it("valide un message complet et normalise l'e-mail", () => {
    const r = contactSchema.parse(base);
    expect(r.email).toBe("camille@exemple.fr");
    expect(r.phone).toBeNull();
  });

  it("refuse un message trop court ou un sujet inconnu", () => {
    expect(contactSchema.safeParse({ ...base, message: "Salut" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...base, topic: "Spam" }).success).toBe(false);
  });
});

vi.mock("@/lib/env", () => ({
  publicEnv: { supabaseUrl: "https://projet.supabase.co", supabaseKey: "cle", siteUrl: "" },
}));
