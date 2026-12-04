/**
 * Parcours d'achat (spec 22, tests 1, 2, 3, 5, 10, 11 ; acceptation phase 7) : fiche → tiroir →
 * page panier → checkout → instructions de virement (copier, QR, PDF) → e-mail 1 ; l'œuvre
 * apparaît « réservée » pour un autre visiteur. La commande de test est annulée puis supprimée.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect as baseExpect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

const expect = baseExpect.configure({ timeout: 30_000 });

try {
  process.loadEnvFile(".env.local");
} catch {
  // variables déjà présentes dans l'environnement
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = url && serviceKey ? createClient<Database>(url, serviceKey) : null;

/** Œuvres réservées aux autres tests : on n'y touche pas. */
const FIXTURES = [
  "masque-a-gaz-miss-fuck",
  "cafeinoman-seconde-edition-samsofy",
  "a-few-perfect-waves-atsuko-ishii",
];

async function open(page: Page, p: string) {
  await page.goto(p);
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", { timeout: 60_000 });
}

const nb = (s: string) => s.replace(/[  ]/g, " ");

test.describe("commande par virement", () => {
  test.skip(({ isMobile }) => isMobile, "parcours bureau");
  test.skip(!db, "SUPABASE_SERVICE_ROLE_KEY absente : nettoyage impossible");
  test.describe.configure({ timeout: 240_000 });

  const created: string[] = [];
  test.afterAll(async () => {
    for (const id of created) {
      await db!.rpc("cancel_order", { p_order_id: id, p_reason: "test" });
      await db!.from("email_outbox").delete().eq("order_id", id);
      const { data } = await db!.from("orders").select("number").eq("id", id).single();
      if (data) {
        await db!.storage
          .from("documents")
          .remove([`commandes/${data.number}/proforma-${data.number}.pdf`]);
      }
      await db!.from("orders").delete().eq("id", id);
    }
  });

  test("fiche → panier → checkout → instructions de virement, PDF et e-mail", async ({
    page,
    browser,
    context,
  }) => {
    const { data: candidates } = await db!
      .from("artworks")
      .select("id, slug, title, price_cents")
      .eq("status", "available")
      .eq("kind", "unique")
      .not("published_at", "is", null)
      .order("slug")
      .limit(10);
    const artwork = candidates!.find((a) => !FIXTURES.includes(a.slug))!;
    const total = artwork.price_cents + 6000;
    const euros = (c: number) =>
      new RegExp(`${new Intl.NumberFormat("fr-FR").format(c / 100).replace(/[  ]/g, "\\s")}\\s€`);

    // 1. Fiche → tiroir → page panier
    await open(page, `/oeuvres/${artwork.slug}`);
    await page.getByRole("button", { name: "Ajouter au panier" }).first().click();
    const drawer = page.getByRole("dialog", { name: "Panier" });
    await expect(drawer.getByRole("link", { name: artwork.title })).toBeVisible();
    await expect(drawer.getByText(/^60\s€$/)).toBeVisible();
    // Prix manipulé dans le navigateur : sans effet, le panier ne stocke aucun prix (22.5).
    await page.evaluate(() => {
      const cart = JSON.parse(localStorage.getItem("ae:panier") ?? "[]");
      localStorage.setItem(
        "ae:panier",
        JSON.stringify(cart.map((i: object) => ({ ...i, price_cents: 1, unitCents: 1 }))),
      );
    });
    await drawer.getByRole("button", { name: "Ajouter une note" }).click();
    await drawer.getByLabel("Note pour votre commande (facultatif)").fill("Test automatisé");
    await drawer.getByRole("link", { name: "Voir le panier" }).click();
    // Le serveur de développement compile chaque page à la 1re visite : délai large.
    await expect(page.getByRole("heading", { level: 1, name: "Panier" })).toBeVisible({
      timeout: 90_000,
    });
    await page.getByRole("link", { name: /Passer la commande/ }).click();

    // 2. Checkout
    await expect(page).toHaveURL(/\/commande$/, { timeout: 90_000 });
    const form = page.locator("form#commande");
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", {
      timeout: 60_000,
    });
    await expect(
      page.getByText("Paiement sécurisé par virement bancaire — carte bancaire bientôt disponible"),
    ).toBeVisible();
    await expect(page.getByTestId("total-ttc")).toHaveText(euros(total));
    const submit = page.getByRole("button", { name: "COMMANDER AVEC OBLIGATION DE PAIEMENT" });
    await expect(submit).toHaveText("COMMANDER AVEC OBLIGATION DE PAIEMENT");
    await expect(page.getByText(/Carte bancaire ou prépayée — bientôt disponible/)).toBeVisible();
    await expect(form.getByRole("radio", { name: /Carte bancaire/ })).toBeDisabled();
    await expect(form.getByRole("radio", { name: /Virement bancaire/ })).toBeChecked();
    await expect(
      page.getByText(/réservée à votre nom jusqu.au \S+ \d+ \S+ \d{4} à 23/),
    ).toBeVisible();

    // Envoi vide : erreurs sous les champs, focus sur le premier.
    await submit.click();
    await expect(form.getByText("Indiquez votre adresse e-mail.")).toBeVisible();
    await expect(form.getByLabel("Adresse e-mail")).toBeFocused();
    await expect(form.getByLabel("Adresse e-mail")).toHaveAttribute("aria-invalid", "true");

    await form.getByLabel("Adresse e-mail").fill("test+e2e@gmial.com");
    await form.getByRole("button", { name: "test+e2e@gmail.com" }).click();
    await expect(form.getByLabel("Adresse e-mail")).toHaveValue("test+e2e@gmail.com");
    await form.getByLabel("Adresse e-mail").fill("test+e2e@example.com");
    await form.getByLabel("Téléphone").fill("06 12 34 56 78");
    await form.getByLabel("Prénom").fill("Camille");
    await form.getByLabel("Nom", { exact: true }).fill("Test");
    await form.getByRole("combobox", { name: "Adresse", exact: true }).fill("12 rue des Lilas");
    await form.getByLabel("Code postal").fill("69003");
    await form.getByLabel("Ville").fill("Lyon");
    // Hors Union européenne : message sur les droits d'importation.
    await form.getByLabel("Pays").selectOption("CH");
    await expect(form.getByText(/droits et taxes d'importation/)).toBeVisible();
    await form.getByLabel("Pays").selectOption("FR");

    await submit.click();
    await expect(form.getByText(/Cochez la case pour accepter/)).toBeVisible();
    await expect(form.getByRole("checkbox", { name: /J'ai lu et j'accepte/ })).toBeFocused();
    await page.keyboard.press("Space");
    await submit.click();

    // 3. Instructions de virement
    await expect(page).toHaveURL(/\/commande\/confirmation\/AE-\d{2}-\d{5,}\?t=[a-f0-9]{48}$/, {
      timeout: 60_000,
    });
    const confirmationUrl = page.url();
    const number = /AE-\d{2}-\d{5,}/.exec(confirmationUrl)![0];
    const { data: order } = await db!
      .from("orders")
      .select("id, payment_reference, total_cents, subtotal_cents, customer_note")
      .eq("number", number)
      .single();
    created.push(order!.id);
    expect(order!.subtotal_cents).toBe(artwork.price_cents);
    expect(order!.total_cents).toBe(total);
    expect(order!.customer_note).toBe("Test automatisé");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: `Merci Camille, votre commande ${number} est enregistrée.`,
      }),
    ).toBeVisible();
    await expect(page.getByText(/Votre œuvre est réservée à votre nom jusqu.au/)).toBeVisible();
    const card = page.locator("section", {
      has: page.getByRole("heading", { name: "Vos informations de virement" }),
    });
    const { data: settings } = await db!.rpc("public_settings");
    const bank = (settings as { bank: { account_holder: string; iban: string; bic: string } }).bank;
    const iban = bank.iban.replace(/\s/g, "").toUpperCase();
    await expect(card.getByText(bank.account_holder, { exact: true })).toBeVisible();
    await expect(
      card.getByText(iban.replace(/(.{4})(?=.)/g, "$1 "), { exact: true }),
    ).toBeVisible();
    await expect(
      card.getByText(bank.bic.replace(/\s/g, "").toUpperCase(), { exact: true }),
    ).toBeVisible();
    await expect(card.getByText(order!.payment_reference, { exact: true }).first()).toBeVisible();
    const amount = nb(
      new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(total / 100),
    );
    // Montant exact, à 2 décimales (« 510,00 € »).
    await expect(card.getByText(new RegExp(amount.replace(/\s/g, "\\s"))).first()).toBeVisible();
    await expect(card.getByRole("img", { name: /QR code de virement/ })).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Suivi de la commande" })
        .locator('[aria-current="step"]'),
    ).toContainText("Virement");

    // Boutons « Copier » : IBAN copié sans espace.
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await card.getByRole("button", { name: "Copier l'IBAN" }).click();
    await expect(card.getByText("IBAN copié")).toBeAttached();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(iban);
    await card.getByRole("button", { name: "Copier la référence" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      order!.payment_reference,
    );

    // Facture proforma téléchargeable.
    const pdfHref = await page
      .getByRole("link", { name: "Télécharger la facture proforma (PDF)" })
      .getAttribute("href");
    const pdf = await page.request.get(pdfHref!);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

    // E-mail 1 : déposé dans .emails/ en développement (sans clé Resend), avec les mêmes informations.
    if (!process.env.RESEND_API_KEY) {
      const dir = path.join(process.cwd(), ".emails");
      let html = "";
      await expect
        .poll(
          () => {
            if (!existsSync(dir)) return false;
            const found = readdirSync(dir)
              .filter((d) => d.includes(number.toLowerCase()))
              .map((d) => path.join(dir, d, "message.html"))
              .filter((f) => existsSync(f))
              .map((f) => readFileSync(f, "utf8"))
              .find(
                (h) =>
                  h.includes("nos coordonnées pour le virement") ||
                  h.includes(order!.payment_reference),
              );
            html = found ?? "";
            return !!found;
          },
          { timeout: 60_000 },
        )
        .toBe(true);
      const text = nb(html);
      expect(text).toContain(iban.replace(/(.{4})(?=.)/g, "$1 "));
      expect(text).toContain(order!.payment_reference);
      expect(text).toContain(amount);
    }

    // Lien sans jeton valide → 404, sans aucune information (22.11).
    const bad = await page.request.get(`/commande/confirmation/${number}?t=${"0".repeat(48)}`);
    expect(bad.status()).toBe(404);
    expect(await bad.text()).not.toContain(order!.payment_reference);

    // 4. Un autre visiteur voit l'œuvre réservée, sans bouton d'achat (22.3).
    const other = await browser.newPage();
    await open(other, `/oeuvres/${artwork.slug}`);
    await expect(other.getByText(/Réservée/).first()).toBeVisible();
    await expect(other.getByRole("button", { name: "Œuvre réservée" }).first()).toBeDisabled();
    await expect(other.getByRole("button", { name: "Ajouter au panier" })).toHaveCount(0);
    await other.close();

    // Le panier a été vidé.
    await open(page, "/panier");
    await expect(page.locator("#contenu").getByText("Votre panier est vide.")).toBeVisible();
  });
});

test.describe("checkout : mobile", () => {
  test.skip(({ isMobile }) => !isMobile, "parcours mobile");

  test("panier vide puis checkout utilisable au doigt", async ({ page }) => {
    await page.goto("/commande");
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true", {
      timeout: 60_000,
    });
    await expect(page.getByText("Votre panier est vide.")).toBeVisible();

    await page.evaluate(() =>
      localStorage.setItem(
        "ae:panier",
        JSON.stringify([{ slug: "masque-a-gaz-miss-fuck", variantId: null, qty: 1 }]),
      ),
    );
    await page.reload();
    await expect(
      page.getByRole("complementary", { name: "Récapitulatif de la commande" }),
    ).toContainText("Masque à gaz");
    const submit = page.getByRole("button", { name: "COMMANDER AVEC OBLIGATION DE PAIEMENT" });
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeVisible();
    const box = await submit.boundingBox();
    expect(box!.width).toBeGreaterThan(300);
    await page.getByRole("button", { name: "Comment ça marche ?" }).click();
    await expect(
      page.getByRole("dialog", { name: /Payer votre œuvre par virement/ }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});
