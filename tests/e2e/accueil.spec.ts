import { expect as baseExpect, test, type Page } from "@playwright/test";

// Le serveur de développement calcule chaque page à la première visite : délais généreux.
const expect = baseExpect.configure({ timeout: 30_000 });

async function open(page: Page) {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", { timeout: 60_000 });
}

const hero = (page: Page) => page.getByRole("region", { name: "À la une" });
const currentDot = (page: Page) => hero(page).locator('button[aria-current="true"]');

test("la page d'accueil s'affiche en français avec le logo Art Éclat", async ({ page }) => {
  await open(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("img", { name: "Art Éclat, retour à l'accueil" })).toBeVisible();
  await expect(page).toHaveTitle(/Art Éclat/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Art Éclat, galerie d'art contemporain en ligne",
  );
});

test.describe("accueil : ordinateur", () => {
  test.skip(({ isMobile }) => isMobile, "parcours bureau");

  test("sections dans l'ordre de home_sections (captures 01, 03 à 09)", async ({ page }) => {
    await open(page);
    const titles = (await page.locator("main section h2").allTextContents()).map((t) =>
      t.replace(/[\s  ]+/g, " ").trim(),
    );
    const expected = [
      "NOS SÉLECTIONS",
      "NOUVEAUTÉS : TOUT JUSTE ARRIVÉES !",
      "EXPLOREZ NOS UNIVERS ARTISTIQUES",
      "NOTRE ARTISTE PEINTRE PHARE",
      "LES ÉDITIONS D'ART",
      "OBEY – SHEPARD FAIREY",
      "NOS SCULPTURES & OBJETS D'ART",
      "NOS ŒUVRES SUR PAPIER",
      "ART ÉCLAT, GALERIE D'ART CONTEMPORAIN EN LIGNE",
      "COMMENT ACHETER EN 3 ÉTAPES",
      "VOS QUESTIONS",
    ];
    // Chaque titre attendu apparaît, dans cet ordre (espaces insécables normalisées).
    let from = 0;
    for (const title of expected) {
      const i = titles.findIndex((t, n) => n >= from && t.includes(title));
      expect(i, `section « ${title} »`).toBeGreaterThanOrEqual(from);
      from = i + 1;
    }
    // Avis : masqués tant qu'aucun avis réel n'est publié (8.16).
    await expect(page.getByRole("heading", { name: /ILS NOUS ONT FAIT CONFIANCE/ })).toHaveCount(0);
    // Pas de mention du moyen de paiement avant la commande (D34).
    await expect(page.locator("main")).not.toContainText(/virement/i);
  });

  test("carrousel hero : lecture automatique 2,5 s, pause au survol et bouton pause", async ({
    page,
  }) => {
    await open(page);
    const first = await currentDot(page).getAttribute("aria-label");
    await expect(currentDot(page)).not.toHaveAttribute("aria-label", first!, { timeout: 4_500 });

    // Au survol, le carrousel s'arrête.
    await hero(page).hover();
    const hovered = await currentDot(page).getAttribute("aria-label");
    await page.waitForTimeout(5_000);
    await expect(currentDot(page)).toHaveAttribute("aria-label", hovered!);

    // Bouton pause (WCAG 2.2.2), puis navigation par les points au clavier.
    await page.mouse.move(0, 0);
    await hero(page)
      .getByRole("button", { name: /Mettre en pause/ })
      .click();
    await page.mouse.move(0, 0);
    const paused = await currentDot(page).getAttribute("aria-label");
    await page.waitForTimeout(5_000);
    await expect(currentDot(page)).toHaveAttribute("aria-label", paused!);
    await hero(page)
      .getByRole("button", { name: /Diapositive 1 sur/ })
      .press("Enter");
    await expect(currentDot(page)).toHaveAttribute("aria-label", /Diapositive 1 sur/);
    // Seule la diapositive visible est atteignable au clavier.
    await expect(hero(page).getByRole("link", { name: /VOIR LA COLLECTION/ })).toHaveCount(1);
  });

  test("nouveautés : 6 à 12 œuvres disponibles et bouton vers toutes les œuvres", async ({
    page,
  }) => {
    await open(page);
    const section = page.getByRole("region", { name: /NOUVEAUTÉS/ }).first();
    const cards = section.locator("article");
    await expect(cards.first()).toBeVisible();
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(6);
    expect(count).toBeLessThanOrEqual(12);
    await expect(section.getByText(/VENDU|RÉSERVÉE/)).toHaveCount(0);
    await expect(section.getByRole("link", { name: "VOIR TOUTES LES ŒUVRES" })).toHaveAttribute(
      "href",
      "/collections/toutes-les-oeuvres",
    );
  });

  test("FAQ : accordéons au clavier, valeurs reprises des réglages", async ({ page }) => {
    await open(page);
    const question = page.getByRole("button", {
      name: /Combien de temps l'œuvre m'est-elle réservée/,
    });
    await question.focus();
    await page.keyboard.press("Enter");
    await expect(question).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText(/^7 jours à compter de la commande/)).toBeVisible();
    await expect(page.locator("main")).not.toContainText("{{");
  });
});

test.describe("accueil : mobile", () => {
  test.skip(({ isMobile }) => !isMobile, "parcours mobile");

  test("carrousel hero : glissement au doigt", async ({ page }) => {
    await open(page);
    // Pause d'abord, pour que seule la glissade change la diapositive.
    await hero(page)
      .getByRole("button", { name: /Mettre en pause/ })
      .click();
    const before = await currentDot(page).getAttribute("aria-label");
    const box = (await hero(page).boundingBox())!;
    const y = box.y + box.height / 3;
    const target = hero(page);
    await target.dispatchEvent("pointerdown", {
      pointerType: "touch",
      clientX: box.width - 40,
      clientY: y,
    });
    await target.dispatchEvent("pointerup", { pointerType: "touch", clientX: 40, clientY: y });
    await expect(currentDot(page)).not.toHaveAttribute("aria-label", before!);
  });
});

test.describe("mouvement réduit", () => {
  test.use({ reducedMotion: "reduce" });
  test.skip(({ isMobile }) => isMobile, "un seul profil suffit");

  test("pas de lecture automatique", async ({ page }) => {
    await open(page);
    await expect(currentDot(page)).toHaveAttribute("aria-label", /Diapositive 1 sur/);
    await page.waitForTimeout(5_500);
    await expect(currentDot(page)).toHaveAttribute("aria-label", /Diapositive 1 sur/);
  });
});
