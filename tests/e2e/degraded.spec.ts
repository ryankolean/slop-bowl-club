import { expect, test, type Page } from "@playwright/test";
import type { ViteDevServer } from "vite";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";
import { COLOR } from "../../src/styles/tokens.ts";
import { fakeImageApi, openHarness, startHarness } from "./share/server.ts";

// T36, Review Focus 5: the app keeps working when the network does not (spec: Empty, loading and
// error states; Offline). Photos that 404 or crawl, fonts that never load, the connection dropping
// mid-upload, a blocked Turnstile script and a fully offline Reveal. Strings in evaluate, since the
// e2e tsconfig has no DOM lib.
type HarnessWindow = { shareHarness: { version: string; upload: (b: Bowl) => Promise<string> } };

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "extra" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const CODE = encode(BOWL);
const BROCCOLI = "**/broccoli*.webp";
const PILE = '[data-item="broccoli"] [data-part="pile-image"]';
const SHADOW = '[data-item="broccoli"] [data-part="shadow"]';

const NO_WEB_SHARE = `
  delete Navigator.prototype.share;
  delete Navigator.prototype.canShare;
`;

// A failed or offline fetch logs "Failed to load resource" by design; anything else is a bug.
function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) {
      errors.push(m.text());
    }
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function openReveal(page: Page) {
  await page.goto(`/s/${CODE}`);
  await expect(page.getByTestId("reveal")).toBeVisible();
}

test("a photo that 404s shows its color, and the bowl still builds", async ({ page }) => {
  const errors = watch(page);
  await page.route(BROCCOLI, (route) => route.fulfill({ status: 404, body: "" }));
  await openReveal(page);
  const pile = page.locator(PILE);
  await expect(pile).toHaveAttribute("data-fallback", "true");
  // The pile's own shadow path takes the kit's color at full strength; the photo's href is left
  // alone, so no new image paints (the landing hero's LCP rule) and nothing downloads twice.
  const shadow = page.locator(SHADOW);
  await expect(shadow).toHaveAttribute("opacity", "1");
  await expect(shadow).not.toHaveAttribute("fill", COLOR.ink);
  await expect(pile).toHaveAttribute("href", /broccoli.*\.webp$/);

  // Back in the builder, the broken card shows its color tile and still toggles.
  await page.getByTestId("reveal-edit").click();
  await page.getByTestId("tab-veg").click();
  const card = page.getByTestId("card-broccoli");
  // Card photos load lazily, so bring it on screen first.
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveAttribute("data-art", "failed");
  const body = page.getByTestId("card-broccoli-body");
  await body.click();
  await expect(body).toHaveAttribute("aria-pressed", "false");
  await body.click();
  await expect(body).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("a photo slower than 300 ms shows its color first, then the photo", async ({ page }) => {
  const errors = watch(page);
  await page.route(BROCCOLI, async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await openReveal(page);
  const pile = page.locator(PILE);
  const shadow = page.locator(SHADOW);
  await expect(pile).toHaveAttribute("data-fallback", "true");
  await expect(shadow).toHaveAttribute("opacity", "1");
  await expect(pile).not.toHaveAttribute("data-fallback", "true", { timeout: 10_000 });
  // The photo arrived: the shadow is a soft ink shadow again.
  await expect(shadow).toHaveAttribute("fill", COLOR.ink);
  await expect(shadow).not.toHaveAttribute("opacity", "1");
  await expect(pile).toHaveAttribute("href", /broccoli.*\.webp$/);
  expect(errors).toEqual([]);
});

test("fonts that never load hold the image card back 2 s at most", async ({ page }) => {
  const errors = watch(page);
  await page.addInitScript(`
    ${NO_WEB_SHARE}
    Object.defineProperty(FontFaceSet.prototype, "ready", { get: () => new Promise(() => {}) });
  `);
  await openReveal(page);
  await page.getByTestId("reveal-share-image").click();
  await expect(page.getByTestId("sheet-share")).toBeVisible();
  const started = Date.now();
  const download = page.waitForEvent("download", { timeout: 10_000 });
  await page.getByTestId("share-sheet-square").click();
  expect((await download).suggestedFilename()).toMatch(/-square\.png$/);
  // 2 s for the font, then the render itself.
  expect(Date.now() - started).toBeLessThan(8_000);
  expect(errors).toEqual([]);
});

test("offline, the Reveal still copies its link and the builder still works", async ({
  page,
  context,
}) => {
  const errors = watch(page);
  await page.addInitScript(NO_WEB_SHARE);
  await openReveal(page);
  await context.setOffline(true);
  await page.getByTestId("reveal-share-link").click();
  await expect(page.getByTestId("toast")).toHaveText("Link copied");
  await page.getByTestId("reveal-edit").click();
  await page.getByTestId("tab-veg").click();
  const body = page.getByTestId("card-corn-body");
  await body.click();
  await expect(body).toHaveAttribute("aria-pressed", "true");
  await context.setOffline(false);
  expect(errors).toEqual([]);
});

test.describe("the preview upload", () => {
  let server: ViteDevServer;
  let harness = "";

  test.beforeAll(async () => {
    ({ server, url: harness } = await startHarness());
  });

  test.afterAll(async () => {
    await server.close();
  });

  const upload = (page: Page, bowl: Bowl) =>
    page.evaluate((b) => (globalThis as unknown as HarnessWindow).shareHarness.upload(b), bowl);

  test("goes offline mid-upload, waits for the connection, then stores", async ({
    page,
    context,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const seen = await fakeImageApi(page, new Set());
    await openHarness(page, harness, "fake");
    // The first PUT dies as the connection drops; it comes back half a second later.
    let dropped = false;
    await page.route(/\/api\/img\//, async (route) => {
      if (dropped) return route.fallback();
      dropped = true;
      await context.setOffline(true);
      await route.abort("internetdisconnected");
      setTimeout(() => void context.setOffline(false), 500);
    });
    expect(await upload(page, BOWL)).toBe("stored");
    expect(seen.map((r) => `${r.method} ${String(r.status)}`)).toEqual([
      "HEAD 404",
      "PUT null",
      "HEAD 404",
      "PUT 201",
    ]);
    expect(errors).toEqual([]);
  });

  test("with the Turnstile script blocked, it skips the upload quietly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const seen = await fakeImageApi(page, new Set());
    await openHarness(page, harness, "blocked");
    expect(await upload(page, BOWL)).toBe("no-token");
    expect(seen.map((r) => `${r.method} ${String(r.status)}`)).toEqual(["HEAD 404"]);
    expect(errors).toEqual([]);
  });
});
