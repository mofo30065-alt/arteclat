import { expect, test } from "@playwright/test";

test("la page d'accueil s'affiche en français avec le logo Art Éclat", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("img", { name: "Art Éclat", exact: true })).toBeVisible();
  await expect(page).toHaveTitle(/Art Éclat/);
});
