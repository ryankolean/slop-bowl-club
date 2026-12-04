import { expect, test } from "@playwright/test";

// T40a: automation never makes a sound. Every Playwright browser sets navigator.webdriver, so the
// audio adapter must not create an AudioContext even after the gestures that unlock audio.
// Strings in evaluate, since the e2e tsconfig has no DOM lib.
const COUNT_CONTEXTS = `(() => {
  window.__sbcAudioContexts = 0;
  for (const name of ["AudioContext", "webkitAudioContext"]) {
    const Base = window[name];
    if (typeof Base !== "function") continue;
    window[name] = class extends Base {
      constructor(...args) {
        super(...args);
        window.__sbcAudioContexts++;
      }
    };
  }
})()`;

test("no AudioContext is created after a user gesture under automation", async ({ page }) => {
  await page.addInitScript(COUNT_CONTEXTS);
  await page.goto("/build");
  await expect(page.getByTestId("page-build")).toBeVisible();
  expect(await page.evaluate("navigator.webdriver")).toBe(true);

  // pointerup and keydown are the unlock gestures (src/audio/unlock.ts).
  const body = page.getByTestId("card-rice-jasmine-body");
  await body.click();
  await expect(body).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Shift");
  expect(await page.evaluate("window.__sbcAudioContexts")).toBe(0);

  // The counter is live: a context built by hand is counted, so the zero above is real.
  // It is closed at once and never connected, so it makes no sound.
  await page.evaluate(
    "(() => { const C = window.AudioContext || window.webkitAudioContext; new C().close(); })()",
  );
  expect(await page.evaluate("window.__sbcAudioContexts")).toBe(1);
});
