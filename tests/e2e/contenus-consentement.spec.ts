import { expect, test, type Page, type Request } from "@playwright/test";

/**
 * Phase 10 : pages de contenu et légales, FAQ, SEO, et consentement (14.5, 20.4).
 * Critère : aucun traceur chargé avant consentement, vérifié sur le réseau.
 */

const TRACKERS =
  /googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com/;

async function open(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", { timeout: 60_000 });
}

/** Enregistre les requêtes vers Google ; elles sont interceptées (rien ne sort vers Google). */
async function watchTrackers(page: Page) {
  const hits: string[] = [];
  await page.route(TRACKERS, (route) => route.fulfill({ status: 204, body: "" }));
  page.on("request", (r: Request) => {
    if (TRACKERS.test(r.url())) hits.push(r.url());
  });
  return hits;
}

test.describe("consentement", () => {
  test.skip(({ isMobile }) => isMobile, "un seul passage suffit");

  test("aucune requête vers Google avant un choix, ni après « Tout refuser »", async ({ page }) => {
    test.setTimeout(240_000); // plusieurs pages, compilées à la première visite en développement
    const hits = await watchTrackers(page);
    await open(page, "/");
    await open(page, "/collections/toutes-les-oeuvres");
    await page.waitForTimeout(1500);
    expect(hits).toEqual([]);

    const banner = page.getByRole("dialog", { name: "Vos choix sur les cookies" });
    const refuse = banner.getByRole("button", { name: "Tout refuser" });
    test.skip(
      !(await refuse.isVisible()),
      "aucun identifiant GA4 / Google Ads configuré : le bandeau ne s'affiche pas (D30)",
    );

    // « Tout refuser » au même niveau que « Tout accepter » (14.5).
    const accept = banner.getByRole("button", { name: "Tout accepter" });
    expect(await refuse.getAttribute("class")).toBe(await accept.getAttribute("class"));

    await refuse.click();
    await open(page, "/faq");
    await page.waitForTimeout(1500);
    expect(hits).toEqual([]);

    // Changement d'avis via « Gérer mes cookies » : les balises se chargent alors seulement.
    await page.getByRole("button", { name: "Gérer mes cookies" }).click();
    await banner.getByRole("button", { name: "Tout accepter" }).click();
    await expect.poll(() => hits.length).toBeGreaterThan(0);
  });

  test("« Gérer mes cookies » reste accessible dans le pied de page", async ({ page }) => {
    await open(page, "/legal/cookies");
    await page.getByRole("contentinfo").getByRole("button", { name: "Gérer mes cookies" }).click();
    await expect(page.getByRole("dialog", { name: "Vos choix sur les cookies" })).toBeVisible();
  });
});

test.describe("pages de contenu et légales", () => {
  test("pages légales : repères remplacés, lien de rétractation dans le pied de page", async ({
    page,
  }) => {
    for (const path of ["/legal/cgv", "/legal/mentions-legales", "/legal/confidentialite"]) {
      await open(page, path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("main")).not.toContainText("{{");
    }
    await expect(
      page.getByRole("contentinfo").getByRole("link", { name: "Renoncer au contrat ici" }),
    ).toHaveAttribute("href", "/renoncer-au-contrat");
  });

  test("FAQ : recherche et données structurées FAQPage", async ({ page }) => {
    await open(page, "/faq");
    const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(jsonLd.some((t) => t.includes('"FAQPage"'))).toBe(true);
    await page.getByLabel("Rechercher une question").fill("colis abîmé");
    await expect(page.getByRole("button", { name: /colis est abîmé/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /changer d'avis/ })).toBeHidden();
  });

  test("paiement sécurisé : les deux moyens de paiement présentés (D34)", async ({ page }) => {
    await open(page, "/pages/paiement-securise");
    await expect(page.locator("main")).toContainText("Virement bancaire");
    await expect(page.locator("main")).toContainText("bientôt disponible");
  });

  test("contact : erreurs liées aux champs", async ({ page }) => {
    await open(page, "/contact");
    await page.getByRole("button", { name: "Envoyer mon message" }).click();
    const name = page.getByLabel("Nom", { exact: true });
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Indiquez votre nom.")).toBeVisible();
  });
});

test.describe("SEO", () => {
  test("robots.txt et sitemap.xml", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /panier");
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/oeuvres/");
    expect(sitemap).toContain("/collections/");
    expect(sitemap).toContain("/legal/cgv");
    expect(sitemap).not.toContain("/panier");
  });
});
