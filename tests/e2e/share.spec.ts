import { expect, test, type Page } from "@playwright/test";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";

// T36: the share matrix in a real browser (spec: Sharing > Share actions, Image cards; W20 C and
// D). Web Share is stubbed per test with an init script, so both sides of "can share files" are
// pinned on every engine. Strings in evaluate, since the e2e tsconfig has no DOM lib.
const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "extra" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const CODE = encode(BOWL);

const NO_WEB_SHARE = `
  delete Navigator.prototype.share;
  delete Navigator.prototype.canShare;
`;

// Records what the page shared. `mode` is "share" (resolves) or "cancel" (AbortError).
const fakeWebShare = (mode: "share" | "cancel") => `
  window.__shared = [];
  Object.defineProperty(Navigator.prototype, "canShare", {
    configurable: true,
    value: (d) => Boolean(d && d.files && d.files.every((f) => f.type === "image/png")),
  });
  Object.defineProperty(Navigator.prototype, "share", {
    configurable: true,
    value: async (d) => {
      window.__shared.push({
        title: d.title, text: d.text, url: d.url,
        files: (d.files || []).map((f) => ({ name: f.name, type: f.type, size: f.size })),
      });
      if (${JSON.stringify(mode)} === "cancel") throw new DOMException("dismissed", "AbortError");
    },
  });
`;

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function openReveal(page: Page) {
  await page.goto(`/s/${CODE}`);
  await expect(page.getByTestId("reveal")).toBeVisible();
}

const shared = (page: Page) =>
  page.evaluate<
    {
      title?: string;
      text?: string;
      url?: string;
      files: { name: string; type: string; size: number }[];
    }[]
  >("window.__shared");

test("without Web Share, Share image opens the sheet with the link, Copy link and downloads", async ({
  page,
}) => {
  const errors = watch(page);
  await page.addInitScript(NO_WEB_SHARE);
  await openReveal(page);
  await page.getByTestId("reveal-share-image").click();
  await expect(page.getByTestId("sheet-share")).toBeVisible();
  await expect(page.getByTestId("share-sheet-link")).toHaveValue(new RegExp(`/s/${CODE}$`));
  expect(
    await page.evaluate<number>(
      "document.documentElement.scrollWidth - document.documentElement.clientWidth",
    ),
  ).toBe(0);

  await page.getByTestId("share-sheet-copy").click();
  await expect(page.getByTestId("toast")).toHaveText("Link copied");

  for (const kind of ["story", "square"] as const) {
    const download = page.waitForEvent("download");
    await page.getByTestId(`share-sheet-${kind}`).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(new RegExp(`-${kind}\\.png$`));
    const path = await file.path();
    expect(path).toBeTruthy();
  }
  await expect(page.getByTestId("toast")).toHaveText("Image saved");

  await page.getByTestId("share-sheet-close").click();
  await expect(page.getByTestId("sheet-share")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("without Web Share, Share link copies the link and says so", async ({ page, browserName }) => {
  await page.addInitScript(NO_WEB_SHARE);
  if (browserName === "chromium") {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  }
  await openReveal(page);
  await page.getByTestId("reveal-share-link").click();
  await expect(page.getByTestId("toast")).toHaveText("Link copied");
  if (browserName === "chromium") {
    expect(await page.evaluate<string>("navigator.clipboard.readText()")).toMatch(
      new RegExp(`/s/${CODE}$`),
    );
  }
});

test("where files can be shared, Share image sends the story PNG with the name and link", async ({
  page,
}) => {
  const errors = watch(page);
  await page.addInitScript(fakeWebShare("share"));
  await openReveal(page);
  await page.getByTestId("reveal-share-image").click();
  await expect.poll(async () => (await shared(page)).length).toBe(1);
  const [s] = await shared(page);
  expect(s?.files).toHaveLength(1);
  expect(s?.files[0]?.type).toBe("image/png");
  expect(s?.files[0]?.name).toMatch(/-story\.png$/);
  expect(s?.files[0]?.size).toBeGreaterThan(10_000);
  const name = await page.getByTestId("reveal-name").locator("span").first().textContent();
  expect(s?.title).toBe(name);
  expect(s?.text).toMatch(new RegExp(`^${name ?? ""} .*/s/${CODE}$`));
  await expect(page.getByTestId("sheet-share")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Share link uses Web Share where it exists, and a dismissed share does nothing", async ({
  page,
}) => {
  await page.addInitScript(fakeWebShare("cancel"));
  await openReveal(page);
  await page.getByTestId("reveal-share-link").click();
  await expect.poll(async () => (await shared(page)).length).toBe(1);
  expect((await shared(page))[0]?.url).toMatch(new RegExp(`/s/${CODE}$`));
  await page.getByTestId("reveal-share-image").click();
  await expect.poll(async () => (await shared(page)).length).toBe(2);
  await expect(page.getByTestId("toast")).toHaveCount(0);
  await expect(page.getByTestId("sheet-share")).toHaveCount(0);
});

test("Download opens the sheet, and Save video says it is not ready yet", async ({ page }) => {
  await page.addInitScript(NO_WEB_SHARE);
  await openReveal(page);
  await page.getByTestId("reveal-save-video").click();
  await expect(page.getByTestId("toast")).toContainText("Video isn't ready");
  await page.getByTestId("reveal-download").click();
  await expect(page.getByTestId("sheet-share")).toBeVisible();
  await expect(page.getByTestId("share-sheet-video")).toHaveCount(0);
});

test.describe("on desktop", () => {
  // A desktop browser, not a phone stretched to 1280: mobile emulation zooms the layout viewport.
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("the sheet is a popover by Share image", async ({ page }) => {
    await page.addInitScript(NO_WEB_SHARE);
    await openReveal(page);
    const button = page.getByTestId("reveal-share-image");
    await button.click();
    const popover = page.getByTestId("popover-share");
    await expect(popover).toBeVisible();
    const [b, p] = await Promise.all([button.boundingBox(), popover.boundingBox()]);
    expect(b && p).toBeTruthy();
    // It opens just below the button, or above it when there is no room below.
    const below = p && b ? Math.abs(p.y - (b.y + b.height)) : Infinity;
    const above = p && b ? Math.abs(p.y + p.height - b.y) : Infinity;
    expect(Math.min(below, above)).toBeLessThan(20);
    await page.keyboard.press("Escape");
    await expect(popover).toHaveCount(0);
    await expect(button).toBeFocused();
  });
});
