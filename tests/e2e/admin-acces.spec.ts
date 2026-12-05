import { expect, test } from "@playwright/test";

test.describe("accès à l'administration", () => {
  test("l'ancienne adresse /admin n'existe plus (404)", async ({ page }) => {
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
    await expect(page.getByText("Tableau de bord")).toHaveCount(0);
  });

  for (const path of [
    "/bif",
    "/bif/parametres",
    "/bif/parametres/banque",
    "/bif/oeuvres",
    "/bif/commandes/releve",
    "/bif/journal",
  ]) {
    test(`${path} sans session admin → page de connexion, rien de l'admin`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/bif\/connexion$/);
      await expect(page.getByText("Tableau de bord")).toHaveCount(0);
    });
  }

  test("les exports CSV ne fuient pas sans session admin", async ({ request }) => {
    for (const path of ["/bif/clients/export", "/bif/newsletter/export"]) {
      const response = await request.get(path);
      expect(response.status()).toBe(404);
      expect(await response.text()).not.toContain("@");
    }
  });

  test("la connexion refuse un mauvais mot de passe sans dire si le compte existe", async ({
    page,
  }) => {
    await page.goto("/bif/connexion");
    await page.getByLabel("Adresse e-mail").fill("inconnu@example.com");
    await page.getByLabel("Mot de passe").fill("mauvais-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByText("E-mail ou mot de passe incorrect.")).toBeVisible();
  });
});

test("le guide de style s'affiche et n'est pas indexé", async ({ page }) => {
  await page.goto("/styleguide");
  await expect(page.getByRole("heading", { name: /Guide de style/i })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByText("Réservée", { exact: true }).first()).toBeVisible();
  // Accordéon utilisable au clavier
  const toggle = page.getByRole("button", { name: /Livraison, paiement/ });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
});
