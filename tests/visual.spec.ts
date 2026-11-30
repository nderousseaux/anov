import { test, expect, type Page } from "@playwright/test";

/**
 * Non-régression visuelle des pages publiques (FR / EN / DE).
 * Référence : `pnpm test:visual:update` ; comparaison : `pnpm test:visual`.
 * Projets dédiés : visual-desktop et visual-mobile (non lancés par `test:e2e`).
 */

const LANGS = ["fr", "en", "de"] as const;

const PAGES = [
  "/",
  "/menu",
  "/boutique",
  "/boutique/succes",
  "/cheques-cadeaux",
  "/cheques-cadeaux/succes?session_id=test_session_123",
  "/reservation",
  "/cgv",
  "/mentions-legales",
  "/politique-de-confidentialite",
];

const RESERVATION_FIXTURE = {
  id: "res_visual",
  name: "Jeanne Test",
  email: "jeanne@example.com",
  phone: "0600000000",
  date: "2030-01-15T19:30:00.000Z",
  guests: 4,
  status: "CONFIRMED",
  transactionExpireAt: null,
};

const slug = (path: string) =>
  path.replace(/\?.*$/, "").replace(/^\/$/, "home").replace(/\//g, "_");

async function settle(page: Page) {
  // Fin du splash screen (z-[9999])
  await page
    .locator("div.fixed.inset-0.z-\\[9999\\]")
    .waitFor({ state: "detached", timeout: 15000 })
    .catch(() => undefined);
  await page
    .waitForLoadState("networkidle", { timeout: 5000 })
    .catch(() => undefined);
  // Déclenche les animations d'apparition au scroll, puis revient en haut
  await page.evaluate(async () => {
    const step = Math.max(window.innerHeight / 2, 200);
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(800);
}

async function shot(page: Page, name: string) {
  await settle(page);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    fullPage: true,
    animations: "disabled",
    caret: "hide",
    // Carrousel mobile en autoplay : zone non déterministe
    mask: [page.locator("div.relative:has(> div > .embla__container)")],
    timeout: 30000,
  });
}

test.describe("Visuel : pages publiques", () => {
  test.describe.configure({ timeout: 120000 });
  for (const lang of LANGS) {
    for (const path of PAGES) {
      test(`${slug(path)} [${lang}]`, async ({ page }) => {
        const sep = path.includes("?") ? "&" : "?";
        await page.goto(`${path}${sep}lang=${lang}`);
        await shot(page, `${slug(path)}-${lang}`);
      });
    }

    test(`reservation_succes [${lang}]`, async ({ page }) => {
      await page.route("**/api/reservations/by-session*", (route) =>
        route.fulfill({ json: RESERVATION_FIXTURE }),
      );
      await page.goto(`/reservation/succes?session_id=cs_visual&lang=${lang}`);
      await shot(page, `reservation_succes-${lang}`);
    });
  }

  test("reservation_cancel (chargement)", async ({ page }) => {
    // Réponse jamais envoyée : on capture l'état "loading"
    await page.route("**/api/reservations/cancel*", () => undefined);
    await page.goto("/reservation/cancel?token=visual");
    await shot(page, "reservation_cancel-loading");
  });
});
