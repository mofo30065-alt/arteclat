import { expect as baseExpect, test, type Locator, type Page } from "@playwright/test";

// Le serveur de développement calcule chaque page à la première visite : délais généreux.
const expect = baseExpect.configure({ timeout: 30_000 });

/** Attend que la page soit interactive (le serveur de développement est lent sous Windows). */
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", { timeout: 60_000 });
}

/** Prix affichés dans les cartes, en euros (« À partir de 60 € », « 1 350 € »). */
async function cardPrices(page: Page): Promise<number[]> {
  const texts = await page.locator("article p:last-child").allTextContents();
  return texts.map((t) => {
    const amounts = t.match(/\d[\d\s  ]*(?:,\d+)?\s?€/g) ?? [];
    const last = amounts[amounts.length - 1] ?? "";
    return Number(last.replace(/[^\d,]/g, "").replace(",", "."));
  });
}

const count = (status: Locator) =>
  status.textContent().then((t) => Number((t ?? "").replace(/\D/g, "")));

test.describe("collections : ordinateur", () => {
  test.skip(({ isMobile }) => isMobile, "parcours bureau");

  test("Grand format + prix 500–1 500 € : URL partageable, uniquement des œuvres dans la fourchette", async ({
    page,
  }) => {
    await open(page, "/collections/grand-format");
    const status = page.getByRole("status").filter({ hasText: /œuvre/ });
    const before = await count(status);

    await page.getByRole("button", { name: /^Filtrer/ }).click();
    const drawer = page.getByRole("dialog", { name: "Filtres" });
    await drawer.getByRole("button", { name: "Prix" }).click();
    await drawer.getByRole("spinbutton", { name: /prix minimum/ }).fill("500");
    await drawer.getByRole("spinbutton", { name: /prix maximum/ }).fill("1500");
    const submit = drawer.getByRole("button", { name: /^Voir/ });
    await expect(submit).not.toHaveText(new RegExp(`${before} œuvres`));
    const announced = Number(((await submit.textContent()) ?? "").replace(/\D/g, ""));
    await submit.click();

    await expect(page).toHaveURL(/\/collections\/grand-format\?prix=500-1500$/);
    await expect(drawer).toBeHidden();
    await expect.poll(() => count(status)).toBe(announced);
    await expect(
      page.getByRole("link", { name: /Retirer le filtre 500\s€\s–\s1\s500\s€/ }),
    ).toBeVisible();

    const prices = await cardPrices(page);
    expect(prices.length).toBeGreaterThan(0);
    for (const p of prices) {
      expect(p).toBeGreaterThanOrEqual(500);
      expect(p).toBeLessThanOrEqual(1500);
    }
    // Combinaison de filtres : non indexée.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("les œuvres vendues n'apparaissent qu'en désactivant « En stock uniquement »", async ({
    page,
  }) => {
    await open(page, "/collections/grand-format?prix=500-1500");
    const status = page.getByRole("status").filter({ hasText: /œuvre/ });
    const inStock = await count(status);
    await expect(page.getByText("Vendu", { exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: /^Filtrer/ }).click();
    const drawer = page.getByRole("dialog", { name: "Filtres" });
    const toggle = drawer.getByRole("switch", { name: "En stock uniquement" });
    await expect(toggle).toBeChecked();
    await toggle.uncheck();
    await drawer.getByRole("button", { name: /^Voir/ }).click();

    await expect(page).toHaveURL(/stock=tout/);
    await expect.poll(() => count(status)).toBeGreaterThan(inStock);
    await expect(page.getByText("Vendu", { exact: true }).first()).toBeVisible();
  });

  test("tri par prix croissant et pagination numérotée", async ({ page }) => {
    await open(page, "/collections/toutes-les-oeuvres");
    await page.getByLabel(/Trier par/).selectOption("prix-croissant");
    await expect(page).toHaveURL(/tri=prix-croissant/);
    await expect(page.getByRole("link", { name: "Page 1", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const prices = await cardPrices(page);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(prices).toHaveLength(48);

    await page.getByRole("link", { name: "Page suivante" }).click();
    await expect(page).toHaveURL(/tri=prix-croissant&page=2/);
    await expect(page.getByRole("link", { name: "Page 2", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const next = await cardPrices(page);
    expect(next[0]).toBeGreaterThanOrEqual(prices[prices.length - 1]);
  });

  test("filtres au clavier : Échap ferme le tiroir et rend le focus au bouton", async ({
    page,
  }) => {
    await open(page, "/collections/tableaux-contemporains");
    const button = page.getByRole("button", { name: /^Filtrer/ });
    await button.focus();
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Filtres" });
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(button).toBeFocused();
  });

  test("favori : le cœur ajoute l'œuvre, compteur de l'en-tête et page /favoris", async ({
    page,
  }) => {
    await open(page, "/collections/tableaux-contemporains");
    const first = page.locator("article").first();
    const title = (await first.getByRole("heading").textContent())?.trim() ?? "";
    await first.getByRole("button", { name: /Ajouter .* à mes favoris/ }).click();
    await expect(first.getByRole("button", { name: /Retirer .* de mes favoris/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByRole("link", { name: "Mes favoris (1 œuvre)" })).toBeVisible();

    await page.getByRole("link", { name: "Mes favoris (1 œuvre)" }).click();
    await expect(page).toHaveURL(/\/favoris$/);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible({
      timeout: 20_000,
    });
  });

  test("collection inconnue : page introuvable, non indexée", async ({ page }) => {
    await page.goto("/collections/n-existe-pas");
    await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  });
});

test.describe("collections : mobile", () => {
  test.skip(({ isMobile }) => !isMobile, "parcours mobile");

  test("densité 1 / 2 colonnes et tiroir des filtres utilisable", async ({ page }) => {
    await open(page, "/collections/editions-art");
    const one = page.getByRole("button", { name: "Afficher 1 œuvre par ligne" });
    await one.click();
    await expect(one).toHaveAttribute("aria-pressed", "true");
    const cards = page.locator("article");
    const [a, b] = await Promise.all([cards.nth(0).boundingBox(), cards.nth(1).boundingBox()]);
    expect(b!.y).toBeGreaterThan(a!.y + a!.height - 1); // une seule colonne

    await page.getByRole("button", { name: /^Filtrer/ }).click();
    const drawer = page.getByRole("dialog", { name: "Filtres" });
    await drawer.getByRole("button", { name: "Tailles" }).click();
    await drawer.getByRole("checkbox", { name: /Petit format/ }).check();
    await drawer.getByRole("button", { name: /^Voir/ }).click();
    await expect(page).toHaveURL(/taille=petit/);
  });
});
