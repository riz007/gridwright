import { defineConfig, devices } from "@playwright/test";

const PORT = 5274;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Set PW_CHANNEL=chrome to use an installed Chrome instead of
        // downloading Playwright's build.
        ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
        permissions: ["clipboard-read", "clipboard-write"],
      },
    },
  ],
  webServer: {
    command: "pnpm --filter playground dev",
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
});
