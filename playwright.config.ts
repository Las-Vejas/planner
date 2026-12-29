import { defineConfig, devices } from "@playwright/test";
import { APP_URL } from "./tests/e2e/ports";

/** Runs against the built app and its own throwaway database, never against a real one. */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  // The tests share one database.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { baseURL: APP_URL, locale: "en-GB", timezoneId: "Europe/Luxembourg", trace: "retain-on-failure" },
  projects: [
    { name: "wide", use: { ...devices["Desktop Chrome"] } },
    // The size of an iPhone 16 Pro.
    {
      name: "phone",
      testMatch: /pages\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    command: "node --import tsx tests/e2e/server.ts",
    url: `${APP_URL}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
