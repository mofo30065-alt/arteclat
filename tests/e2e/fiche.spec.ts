import { expect as baseExpect, test, type Page } from "@playwright/test";

// Le serveur de développement calcule chaque page à la première visite : délais généreux.
const expect = baseExpect.configure({ timeout: 30_000 });

const UNIQUE = "/oeuvres/masque-a-gaz-miss-fuck"; // tableau, pièce unique, 450 €, 4 photos
const FORMATS = "/oeuvres/cafeinoman-seconde-edition-samsofy"; // photo en 5 formats
const SOLD = "/oeuvres/a-few-perfect-waves-atsuko-ishii";

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test.describe("fiche œuvre : ordinateur", () => {
  test.skip(({ isMobile }) => isMobile, "parcours bureau");

  test("informations, JSON-LD valide, galerie et visionneuse au clavier", async ({ page }) => {
    await open(page, UNIQUE);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Masque à gaz");
    await expect(page.getByText(/TVA incluse — Livraison assurée : 60\s€/)).toBeVisible();
    await expect(page.getByText("Œuvre originale · Pièce unique")).toBeVisible();
    await expect(page.getByText(/Disponible/).first()).toBeVisible();
    // Avant la commande, le moyen de paiement n'est pas nommé (D34).
    await expect(page.locator("main")).not.toContainText(/virement/i);

    const ld = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}",
    );
    expect(ld["@type"]).toBe("Product");
    expect(ld.additionalType).toBe("https://schema.org/VisualArtwork");
    expect(ld.offers).toMatchObject({
      price: "450.00",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
    });
    expect(ld.image.length).toBeGreaterThan(1);

    // Miniatures : la 2e devient active.
    const thumb = page.getByRole("button", { name: "Afficher la photo 2 sur 4" }).first();
    await thumb.click();
    await expect(thumb).toHaveAttribute("aria-current", "true");

    // Visionneuse : ouverture, flèche droite, Échap rend le focus à l'image.
    const enlarge = page.getByRole("button", { name: /^Agrandir la photo 2 sur 4/ });
    await enlarge.click();
    const viewer = page.getByRole("dialog", { name: "Visionneuse de photos" });
    await expect(viewer).toBeVisible();
    await expect(viewer.getByText("2 / 4")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(viewer.getByText("3 / 4")).toBeVisible();
    await viewer.getByRole("button", { name: "Zoomer", exact: true }).click();
    await expect(viewer.getByRole("button", { name: "Dézoomer" })).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();

    // Accordéons générés à partir des données.
    await page.getByRole("button", { name: "Caractéristiques & style" }).click();
    await expect(page.getByText("N11096-TA-60x60-U").first()).toBeVisible();
    await page.getByRole("button", { name: "Authenticité & certificat" }).click();
    await expect(
      page.getByText("Œuvre confiée par l'artiste, vendue et expédiée par Art Éclat.", {
        exact: false,
      }),
    ).toBeVisible();
  });

  test("ajout au panier : tiroir avec l'œuvre, livraison 60 € et total", async ({ page }) => {
    await open(page, UNIQUE);
    await page.getByRole("button", { name: "Ajouter au panier" }).first().click();
    const cart = page.getByRole("dialog", { name: "Panier" });
    await expect(cart).toBeVisible();
    await expect(cart.getByRole("link", { name: "Masque à gaz" })).toBeVisible();
    await expect(cart.getByText(/^60\s€$/)).toBeVisible();
    await expect(cart.getByRole("link", { name: /Passer la commande · 510\s€/ })).toBeVisible();
    // Moyens de paiement indiqués dès le panier (14.1, D34).
    await expect(cart.getByText(/Paiement sécurisé par virement bancaire/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Panier (1 œuvre)" })).toBeVisible();

    // Une pièce unique ne s'ajoute qu'une fois.
    await page.getByRole("button", { name: "Ajouter au panier" }).first().click();
    await expect(cart).toBeVisible();
    await expect(page.getByRole("button", { name: "Panier (1 œuvre)" })).toBeAttached();
  });

  test("photo en plusieurs formats : le prix suit le format choisi", async ({ page }) => {
    await open(page, FORMATS);
    const price = page.getByText("Prix :").locator("..");
    await expect(price).toContainText(/60\s€/);
    await page.getByRole("radio", { name: /30 × 45 cm/ }).check();
    await expect(price).toContainText(/75\s€/);
    const ld = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}",
    );
    expect(ld.offers["@type"]).toBe("AggregateOffer");
  });

  test("œuvre vendue : achat impossible, lien vers les autres œuvres de l'artiste", async ({
    page,
  }) => {
    await open(page, SOLD);
    await expect(page.getByRole("button", { name: "Œuvre vendue" })).toBeDisabled();
    await expect(page.getByRole("link", { name: /Découvrir d'autres œuvres de/ })).toBeVisible();
  });

  test("« Les œuvres consultées » reprend la fiche vue juste avant", async ({ page }) => {
    await open(page, UNIQUE);
    await open(page, FORMATS);
    const recent = page.getByRole("region", { name: "Les œuvres consultées" });
    await expect(recent.getByRole("heading", { name: "Masque à gaz" })).toBeVisible({
      timeout: 30_000,
    });
  });

  test("œuvre inconnue : page introuvable, non indexée", async ({ page }) => {
    await page.goto("/oeuvres/n-existe-pas");
    await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  });
});

test.describe("fiche œuvre : mobile", () => {
  test.skip(({ isMobile }) => !isMobile, "parcours mobile");

  test("carrousel à points et barre d'achat collante", async ({ page }) => {
    await open(page, UNIQUE);
    const dot = page.getByRole("button", { name: "Afficher la photo 2 sur 4" });
    await dot.click();
    await expect(dot).toHaveAttribute("aria-current", "true");

    const bar = page.locator(".buy-bar");
    await expect(bar).toHaveAttribute("data-visible", "false");
    await page.evaluate(() => {
      const button = [...document.querySelectorAll("button")].find((b) =>
        b.textContent?.includes("Ajouter au panier"),
      );
      window.scrollTo(0, window.scrollY + (button?.getBoundingClientRect().bottom ?? 0) + 400);
    });
    await expect(bar).toHaveAttribute("data-visible", "true");
    await bar.getByRole("button", { name: "Ajouter au panier" }).click();
    await expect(page.getByRole("dialog", { name: "Panier" })).toBeVisible();
  });
});
