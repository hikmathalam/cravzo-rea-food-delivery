import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";
const fixtureURL = "http://127.0.0.1:3101";

export default defineConfig({
  testDir: "./tests/e2e",
  // Both projects share one Next.js server and one PGlite fixture.
  workers: 2,
  use: { baseURL, trace: "retain-on-failure" },
  webServer: [
    {
      command: "node tests/e2e/supabase-fixture.mjs",
      url: fixtureURL + "/auth/v1/settings",
      reuseExistingServer: false,
    },
    {
      command: "npm run build && npm run start -- --port 3100",
      url: baseURL,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: fixtureURL,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_cravzo_fixture",
        NEXT_PUBLIC_APP_URL: baseURL,
        SUPABASE_SECRET_KEY: "sb_secret_cravzo_fixture",
        ORDER_SIM_SECONDS: "3",
        CRAVZO_SMART_OPENAI_API_KEY: "",
        CRAVZO_PLAYWRIGHT: "1",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
});
