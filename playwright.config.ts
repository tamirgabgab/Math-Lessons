import { defineConfig, devices } from "@playwright/test";

/** Browser tests of the production build: `npm run build`, then `npm run e2e`. */
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 860 },
    baseURL: "http://localhost:4174",
    locale: "he-IL",
    trace: "off",
  },
  // not the port of the app itself, whose lessons live in the browser per port
  webServer: { command: "npx vite preview --port 4174 --strictPort", url: "http://localhost:4174", reuseExistingServer: !process.env.CI },
});
