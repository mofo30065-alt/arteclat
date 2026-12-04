import { expect, test, type Page } from "@playwright/test";

/** Attend que l'en-tête soit interactif (le serveur de développement est lent sous Windows). */
async function open(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", { timeout: 60_000 });
}

test.describe("structure : ordinateur", () => {
  test.skip(({ isMobile }) => isMobile, "navigation bureau");

  test("méga-menu au clavier : Entrée ouvre, Tab parcourt, Échap ferme et rend le focus", async ({
    page,
  }) => {
    await open(page);
    const trigger = page.getByRole("button", { name: "TABLEAUX", exact: true });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");

    const panel = page.locator(`#${await trigger.getAttribute("aria-controls")}`);
    await expect(panel.getByRole("link", { name: "– Envie de couleurs" })).toBeVisible();
    await expect(panel.getByRole("link", { name: /PETIT FORMAT/ })).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(panel.getByRole("link", { name: "– Envie de couleurs" })).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    await expect(panel.getByRole("link", { name: "– Envie de couleurs" })).toBeHidden();
  });

  test("méga-menu au survol, fermé à la sortie de la souris", async ({ page }) => {
    await open(page);
    const trigger = page.getByRole("button", { name: "ÉDITIONS D'ART", exact: true });
    await trigger.hover();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.mouse.move(640, 790);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  test("recherche : tiroir du haut, focus dans le champ, Échap rend le focus au bouton", async ({
    page,
  }) => {
    await open(page);
    const button = page.getByRole("button", { name: "Rechercher" });
    await button.click();
    const input = page.getByRole("searchbox");
    await expect(input).toBeFocused();
    await input.fill("obey");
    await expect(page.getByRole("link", { name: /OBEY/ }).first()).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Rechercher" })).toBeHidden();
    await expect(button).toBeFocused();
  });

  test("panier : tiroir de droite fermé par Échap", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Panier" }).click();
    const drawer = page.getByRole("dialog", { name: "Panier" });
    await expect(drawer.getByText("Votre panier est vide.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("lien d'évitement et pied de page", async ({ page }) => {
    await open(page);
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Aller au contenu" });
    await expect(skip).toBeFocused();
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("heading", { name: "Newsletter" })).toBeVisible();
    await expect(footer.getByRole("link", { name: "Renoncer au contrat ici" })).toBeVisible();
    // Le moyen de paiement n'est détaillé qu'au panier et au checkout (D34).
    await expect(footer.getByText("Paiement sécurisé", { exact: true }).first()).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/virement/i);
    // Case de consentement non pré-cochée (spec 14.6).
    await expect(footer.getByRole("checkbox")).not.toBeChecked();
  });

  test("« Gérer mes cookies » ouvre le panneau de choix", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Gérer mes cookies" }).click();
    await expect(page.getByRole("dialog", { name: "Vos choix sur les cookies" })).toBeVisible();
  });
});

test.describe("structure : mobile", () => {
  test.skip(({ isMobile }) => !isMobile, "navigation mobile");

  test("menu plein écran, sous-panneau et retour", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    await menu.getByRole("button", { name: "TABLEAUX" }).click();
    const back = menu.getByRole("button", { name: "Retour" });
    await expect(back).toBeFocused();
    await expect(menu.getByRole("link", { name: "– Street art" })).toBeVisible();
    await back.click();
    await expect(menu.getByRole("button", { name: "TABLEAUX" })).toBeFocused();
    await menu.getByRole("button", { name: "Fermer" }).click();
    await expect(menu).toBeHidden();
  });
});

test.describe("mouvement réduit", () => {
  test.use({ reducedMotion: "reduce" });

  test("le bandeau d'annonce ne défile pas tout seul", async ({ page }) => {
    await open(page);
    const active = page.locator('.announcement[data-active="true"]');
    const first = await active.textContent();
    await page.waitForTimeout(6_000);
    await expect(active).toHaveText(first ?? "");
  });
});
