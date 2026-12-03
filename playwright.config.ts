import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env["CI"]);

export default defineConfig({
  testDir: "./tests",
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  ...(isCI ? { workers: 2 } : {}),
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL: "http://localhost:8787", trace: "retain-on-failure" },
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: "disabled", caret: "hide" },
  },
  projects: [
    // Emulated devices only (owner decision): Pixel 7 for Chromium, iPhone 13 for WebKit.
    {
      name: "e2e-chromium",
      testDir: "./tests/e2e",
      use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } },
    },
    {
      name: "e2e-webkit",
      testDir: "./tests/e2e",
      use: { ...devices["iPhone 13"], viewport: { width: 375, height: 812 } },
    },
    // Each visual fixture sets its own viewport (375, 768 or 1280); see docs/factory/visual-checks.md.
    {
      name: "visual",
      testDir: "./tests/visual",
      // C9 baseline paths: tests/visual/__screenshots__/<fixtureId>-<width>.png
      snapshotPathTemplate: "{testDir}/__screenshots__/{arg}{ext}",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        contextOptions: { reducedMotion: "reduce" },
      },
    },
    // axe checks on every fixture (T46); runs in the CI visual job's pinned image.
    {
      name: "a11y",
      testDir: "./tests/a11y",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        contextOptions: { reducedMotion: "reduce" },
      },
    },
  ],
  webServer: {
    command: "npm run dev:worker",
    url: "http://localhost:8787/api/health",
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
