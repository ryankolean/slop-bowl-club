import { defineConfig, devices } from "@playwright/test";
import { STORAGE_KEYS } from "./src/contracts/constants.ts";

const isCI = Boolean(process.env["CI"]);
const baseURL = "http://localhost:8787";

// Playwright's WebKit has no mute switch, so e2e runs start with the app's sound toggle off instead
// of playing pick sounds through the machine's speakers. Visual and a11y stay unset: they run in
// headless Chromium, which is already muted, and sound off would change how the header toggle looks.
const soundOff = {
  cookies: [],
  origins: [
    { origin: baseURL, localStorage: [{ name: STORAGE_KEYS.local.sound, value: "false" }] },
  ],
};

export default defineConfig({
  testDir: "./tests",
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  ...(isCI ? { workers: 2 } : {}),
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL, trace: "retain-on-failure" },
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: "disabled", caret: "hide" },
  },
  projects: [
    // Emulated devices only (owner decision): Pixel 7 for Chromium, iPhone 13 for WebKit.
    {
      name: "e2e-chromium",
      testDir: "./tests/e2e",
      use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 }, storageState: soundOff },
    },
    {
      name: "e2e-webkit",
      testDir: "./tests/e2e",
      use: {
        ...devices["iPhone 13"],
        viewport: { width: 375, height: 812 },
        storageState: soundOff,
      },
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
