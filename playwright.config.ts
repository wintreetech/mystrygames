import { defineConfig } from "@playwright/test";
import "dotenv/config";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3001);
const baseURL = `http://localhost:${port}`;
const testDatabase = process.env.TEST_DATABASE_URL;
if (testDatabase && !new URL(testDatabase).pathname.endsWith("_test")) throw new Error("Use a dedicated Playwright database ending in _test.");

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 65000,
  use: { baseURL, channel: process.env.TEST_BROWSER_CHANNEL, trace: "retain-on-failure", actionTimeout: 12000 },
  webServer: {
    command: `node node_modules/next/dist/bin/next dev --hostname localhost --port ${port}`,
    url: baseURL, timeout: 120000, reuseExistingServer: process.env.PLAYWRIGHT_USE_EXISTING_SERVER === "true",
    env: {
      APP_URL: baseURL, DATABASE_URL: testDatabase ?? "", EMAIL_PROVIDER: "", PAYMENTS_MODE: "simulation",
      ENABLE_CREDIT_PURCHASES: testDatabase ? "true" : "false", AUTH_SECRET: "playwright-development-fixture-secret",
    },
  },
});
