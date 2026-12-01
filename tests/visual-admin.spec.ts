import { test, expect, type Page } from "@playwright/test";
import { config } from "dotenv";

/**
 * Non-régression visuelle de l'administration (données de la base de dev, horloge figée).
 * Utilise ADMIN_LOGIN / ADMIN_PASSWD de .env.local.
 */
config({ path: ".env.local" });

const FIXED_NOW = new Date("2030-01-15T10:00:00");

async function login(page: Page) {
  const res = await page.request.post("/api/admin/auth", {
    data: {
      username: process.env.ADMIN_LOGIN,
      password: process.env.ADMIN_PASSWD,
    },
  });
  expect(res.ok()).toBeTruthy();
  await page.clock.setFixedTime(FIXED_NOW);
}

async function shot(page: Page, name: string) {
  await page
    .waitForLoadState("networkidle", { timeout: 8000 })
    .catch(() => undefined);
  await page.waitForTimeout(1500);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    fullPage: true,
    animations: "disabled",
    caret: "hide",
    maxDiffPixels: 400, // bruit constant sur /admin/reservation (~160 px)
    timeout: 30000,
  });
}

test.describe("Visuel : administration", () => {
  test.describe.configure({ timeout: 120000 });

  const PAGES = [
    "/admin",
    "/admin/reservation",
    "/admin/cheques-cadeaux",
    "/admin/offres-gourmandes",
    "/admin/commandes",
    "/admin/clients",
    "/admin/tables",
  ];

  for (const path of PAGES) {
    test(`admin${path.replace("/admin", "") || "_index"}`, async ({ page }) => {
      await login(page);
      await page.goto(path);
      await shot(page, `admin${path.replace(/\//g, "_")}`);
    });
  }

  test("admin/commandes/[id]", async ({ page }) => {
    await login(page);
    const orders = await (await page.request.get("/api/admin/orders")).json();
    await page.goto(`/admin/commandes/${orders.data[0].id}`);
    await shot(page, "admin_commandes_detail");
  });

  test("admin/clients/[email]", async ({ page }) => {
    await login(page);
    const customers = await (
      await page.request.get("/api/admin/customers")
    ).json();
    const email = (customers.data ?? customers.customers)[0].email;
    await page.goto(`/admin/clients/${encodeURIComponent(email)}`);
    await shot(page, "admin_clients_detail");
  });
});
