import { defineConfig } from "@playwright/test";

const engines = ["chromium", "firefox", "webkit"] as const;

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 2,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4177/sbg-event-toolkit/",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  projects: engines.map((browserName) => {
    const executablePath = process.env[`SBG_E2E_${browserName.toUpperCase()}_EXECUTABLE`];
    return {
      name: browserName,
      testMatch: browserName === "chromium" ? "**/*.spec.ts" : "**/core.spec.ts",
      use: { browserName, launchOptions: executablePath ? { executablePath } : {} },
    };
  }),
  webServer: {
    command:
      "npm run build && npm run preview -- --host 127.0.0.1 --port 4177 --strictPort --base /sbg-event-toolkit/",
    url: "http://127.0.0.1:4177/sbg-event-toolkit/",
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
