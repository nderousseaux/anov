import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false, // Exécuter les tests séquentiellement pour éviter les conflits
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // Un seul worker pour éviter les chevauchements
  reporter: "html",
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{arg}{ext}",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "chromium",
      testIgnore: /visual(-admin)?\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "visual-desktop",
      testMatch: /visual(-admin)?\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "visual-mobile",
      testMatch: /visual(-admin)?\.spec\.ts/,
      use: { ...devices["Pixel 5"] },
    },
  ],

  webServer: {
    command: "npx next start",
    url: "http://localhost:3000",
    timeout: 120 * 1000,
    reuseExistingServer: true,
  },
});
