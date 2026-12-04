import { expect, test, type Page } from "@playwright/test";
import { STORAGE_KEYS } from "../../src/contracts/constants.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";

// T39: My bowls (W11) and the install card (N01). Scripts are strings, since the e2e tsconfig has
// no DOM lib.
const KEY = STORAGE_KEYS.local.myBowls;
const two = ARCHETYPES.slice(0, 2).map((a, i) => ({
  code: encode(a.bowl),
  name: deriveBowl(a.bowl).name,
  savedAt: Date.UTC(2026, 10, 30 - i, 12),
}));
const [A, B] = two;
if (!A || !B) throw new Error("need two archetypes");
const overflowX = "document.documentElement.scrollWidth - document.documentElement.clientWidth";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const FIREFOX = "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0";

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function seed(page: Page, bowls: unknown[]) {
  await page.addInitScript(
    `localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(bowls))})`,
  );
}

/** What Chrome does when the app becomes installable; the e2e browsers never fire it themselves. */
const FIRE_PROMPT = `(() => {
  const e = new Event("beforeinstallprompt", { cancelable: true });
  e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; return Promise.resolve(); };
  e.userChoice = Promise.resolve({ outcome: "dismissed", platform: "web" });
  window.dispatchEvent(e);
})()`;

test("rebuilds a saved bowl into the Reveal and removes one with Undo", async ({ page }) => {
  const errors = watch(page);
  await seed(page, two);
  await page.goto("/my");
  const rows = page.getByTestId(/^my-bowls-row-/);
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText(A.name);
  await expect(rows.first()).toContainText(/\d+ kcal · \d+ g P/);
  expect(await page.evaluate(overflowX)).toBe(0);

  await page.getByTestId(`my-bowls-menu-${B.code}`).click();
  await page.getByTestId(`my-bowls-menu-remove-${B.code}`).click();
  await expect(rows).toHaveCount(1);
  await page.getByTestId("toast-undo").click();
  await expect(rows).toHaveCount(2);
  await expect(rows.last()).toHaveAttribute("data-code", B.code);

  await page.getByTestId(`my-bowls-rebuild-${A.code}`).click();
  await expect(page.getByTestId("page-build")).toBeVisible();
  await expect(page.getByTestId("reveal-name")).toContainText(A.name);
  // A rebuilt bowl is yours, not "Someone's slop bowl".
  await expect(page.getByTestId("reveal-save")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the empty state builds a bowl and About sits at the bottom", async ({ page }) => {
  await page.goto("/my");
  await expect(page.getByTestId("my-bowls-empty")).toContainText("Nothing yet");
  await expect(page.getByTestId("my-about")).toBeVisible();
  await page.getByTestId("my-bowls-build").click();
  await expect(page.getByTestId("page-build")).toBeVisible();
});

test.describe("install card with Chrome's saved prompt", () => {
  test.use({ userAgent: FIREFOX });

  test("never shows with a single saved bowl", async ({ page }) => {
    await seed(page, [A]);
    await page.goto("/my");
    await page.evaluate(FIRE_PROMPT);
    await expect(page.getByTestId(`my-bowls-row-${A.code}`)).toBeVisible();
    await expect(page.getByTestId("install-card")).toHaveCount(0);
  });

  test("never shows without a way to install", async ({ page }) => {
    await seed(page, two);
    await page.goto("/my");
    await expect(page.getByTestId(/^my-bowls-row-/)).toHaveCount(2);
    await expect(page.getByTestId("install-card")).toHaveCount(0);
  });

  test("after the second bowl, Add to home screen opens the saved prompt", async ({ page }) => {
    const errors = watch(page);
    await seed(page, two);
    await page.goto("/my");
    await page.evaluate(FIRE_PROMPT);
    const card = page.getByTestId("install-card");
    await expect(card).toBeVisible();
    await card.getByTestId("install-card-add").click();
    await expect.poll(() => page.evaluate("window.__prompted")).toBe(1);
    expect(errors).toEqual([]);
  });

  test("Not now hides it, and it stays hidden after a reload", async ({ page }) => {
    await seed(page, two);
    await page.goto("/my");
    await page.evaluate(FIRE_PROMPT);
    await page.getByTestId("install-card-not-now").click();
    await expect(page.getByTestId("install-card")).toHaveCount(0);
    const until = Number(
      await page.evaluate(
        `localStorage.getItem(${JSON.stringify(STORAGE_KEYS.local.installSnoozeUntil)})`,
      ),
    );
    expect(until).toBeGreaterThan(Date.now() + 29 * 24 * 3600 * 1000);
    await page.reload();
    await page.evaluate(FIRE_PROMPT);
    await expect(page.getByTestId(/^my-bowls-row-/)).toHaveCount(2);
    await expect(page.getByTestId("install-card")).toHaveCount(0);
  });
});

test.describe("install card on iPhone", () => {
  test.use({ userAgent: IPHONE });

  test("opens the 3-step Add to Home Screen sheet", async ({ page }) => {
    const errors = watch(page);
    await seed(page, two);
    await page.goto("/my");
    await page.getByTestId("install-card-add").click();
    const sheet = page.getByTestId("sheet-install");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("listitem")).toHaveCount(3);
    await sheet.getByTestId("install-card-got-it").click();
    await expect(sheet).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
