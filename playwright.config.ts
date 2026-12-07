import { defineConfig, devices } from "@playwright/test";
import { STORAGE_KEYS } from "./src/contracts/constants.ts";

const isCI = Boolean(process.env["CI"]);
const baseURL = "http://localhost:8787";

// No test run may play sound through the machine's speakers (T40a). The app hard-mutes audio under
// automation (navigator.webdriver, src/platform/silence.ts). As a second layer, every Chromium
// project launches with --mute-audio: headless Chromium is not muted by default. WebKit has no mute
// switch, so e2e runs also start with the app's sound toggle off. Visual and a11y keep the toggle
// unset, since sound off would change how the header toggle looks in the baselines.
const muteAudio = { args: ["--mute-audio"] };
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
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 375, height: 812 },
        storageState: soundOff,
        launchOptions: muteAudio,
      },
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
        launchOptions: muteAudio,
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
        launchOptions: muteAudio,
      },
    },
  ],
  // The local D1 needs its tables before the Worker serves the M2 routes (T02b). Applying the
  // migrations is idempotent, and the database in .wrangler/state is kept between runs.
  webServer: {
    command: "npm run db:migrate:local && npm run dev:worker",
    url: "http://localhost:8787/api/health",
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
