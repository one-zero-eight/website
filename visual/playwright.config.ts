import { defineConfig } from "@playwright/test";
import os from "node:os";
import { distDir, port } from "./support/options.ts";
import { TIMEZONE } from "./support/environment.ts";
import { variants, viewports } from "./variants.ts";

export default defineConfig({
  testDir: ".",
  testMatch: "shoot.spec.ts",
  outputDir: "../.vrt/test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: os.availableParallelism(),
  timeout: 90_000,
  reporter: process.env.CI ? [["dot"], ["github"]] : [["dot"]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    deviceScaleFactor: 1,
    timezoneId: TIMEZONE,
    serviceWorkers: "block",
    trace: "retain-on-failure",
    launchOptions: {
      // Nothing but the local server resolves: no request can reach a real host
      args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
    },
  },
  projects: variants.map((variant) => {
    const { width, height, isMobile } = viewports[variant.viewport];
    return {
      name: variant.id,
      use: {
        browserName: "chromium",
        viewport: { width, height },
        isMobile,
        hasTouch: isMobile,
        colorScheme: variant.theme,
        locale: variant.locale === "ru" ? "ru-RU" : "en-US",
      },
    };
  }),
  webServer: {
    command: `node visual/support/serve.ts "${distDir}" ${port}`,
    cwd: "..",
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
