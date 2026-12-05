import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { CONSENT_EVENT, readConsent, saveConsent } from "@/lib/consent";
import { whatsappHref } from "@/lib/site/whatsapp";

vi.mock("@/lib/env", () => ({
  publicEnv: { supabaseUrl: "https://projet.supabase.co", supabaseKey: "cle", siteUrl: "" },
}));

describe("storageUrl", () => {
  it("construit l'URL publique à partir du chemin préfixé par le bucket", async () => {
    const { storageUrl, artworkImageUrl } = await import("@/lib/storage");
    expect(storageUrl("site/accueil/01-image.jpg")).toBe(
      "https://projet.supabase.co/storage/v1/object/public/site/accueil/01-image.jpg",
    );
    expect(artworkImageUrl("masque-a-gaz/photo-1.jpg")).toBe(
      "https://projet.supabase.co/storage/v1/object/public/artworks/masque-a-gaz/photo-1.jpg",
    );
  });

  it("refuse le bucket privé des documents", async () => {
    const { storageUrl } = await import("@/lib/storage");
    expect(() => storageUrl("documents/factures/FA-000001.pdf")).toThrow();
  });
});

describe("whatsappHref", () => {
  it("n'invente pas de numéro : null tant qu'il n'est pas renseigné", () => {
    expect(whatsappHref({ whatsapp_number: null, whatsapp_default_message: "Bonjour" })).toBeNull();
  });

  it("nettoie le numéro et encode le message", () => {
    expect(
      whatsappHref({ whatsapp_number: "+33 6 12 34 56 78", whatsapp_default_message: "Bonjour !" }),
    ).toBe("https://wa.me/33612345678?text=Bonjour%20!");
  });

  it("utilise le numéro de démonstration français au format international", () => {
    expect(
      whatsappHref({ whatsapp_number: "+33 7 48 29 17 57", whatsapp_default_message: null }),
    ).toBe("https://wa.me/33748291757");
  });
});

describe("consentement aux cookies", () => {
  beforeEach(() => window.localStorage.clear());

  it("enregistre le choix et prévient la page", () => {
    const listener = vi.fn();
    window.addEventListener(CONSENT_EVENT, listener);
    saveConsent({ analytics: true, ads: false });
    expect(readConsent()).toMatchObject({ analytics: true, ads: false, v: 1 });
    expect(listener).toHaveBeenCalledOnce();
    window.removeEventListener(CONSENT_EVENT, listener);
  });

  it("redemande le choix après 6 mois", () => {
    saveConsent({ analytics: false, ads: false });
    const sevenMonths = Date.now() + 1000 * 60 * 60 * 24 * 213;
    expect(readConsent(sevenMonths)).toBeNull();
  });

  it("ignore une valeur corrompue", () => {
    window.localStorage.setItem("ae-consent", "{pas du json");
    expect(readConsent()).toBeNull();
  });
});

describe("bandeau d'annonce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const messages = ["PAIEMENT PAR VIREMENT", "LIVRAISON ASSURÉE", "CERTIFICAT"];

  it("fait défiler les messages toutes les 5 secondes", () => {
    render(<AnnouncementBar messages={messages} />);
    const active = () => document.querySelector('[data-active="true"]')?.textContent;
    expect(active()).toBe("PAIEMENT PAR VIREMENT");
    act(() => vi.advanceTimersByTime(5000));
    expect(active()).toBe("LIVRAISON ASSURÉE");
  });

  it("propose des flèches accessibles et masque les messages inactifs", () => {
    render(<AnnouncementBar messages={messages} />);
    act(() => screen.getByRole("button", { name: "Message précédent" }).click());
    expect(document.querySelector('[data-active="true"]')?.textContent).toBe("CERTIFICAT");
    expect(screen.getAllByText(/./, { selector: "p[aria-hidden=true]" })).toHaveLength(2);
  });

  it("ne tourne pas tout seul en mouvement réduit", () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia;
    render(<AnnouncementBar messages={messages} />);
    act(() => vi.advanceTimersByTime(15000));
    expect(document.querySelector('[data-active="true"]')?.textContent).toBe(
      "PAIEMENT PAR VIREMENT",
    );
  });
});
