import { expect, test, type Page } from "@playwright/test";
import type { ViteDevServer } from "vite";
import { imageKey } from "../../src/contracts/api.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { ARCHETYPES } from "../../src/data/archetypes.ts";
import { encode } from "../../src/lib/codec.ts";
import { fakeImageApi, openHarness, startHarness } from "./share/server.ts";

// T36: the link-preview upload in a real browser (spec: Sharing > Unique-bowl image cache, Upload
// guards; C11). The app bundle has no Turnstile site key in local and CI builds, so the real
// upload code runs on the share harness with the test site key, against C11 stand-ins.
type HarnessWindow = { shareHarness: { version: string; upload: (b: Bowl) => Promise<string> } };

const BOWL: Bowl = {
  base: [{ id: "quinoa", portion: "light" }],
  protein: [{ id: "tofu", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "extra" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const CODE = encode(BOWL);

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
const version = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as HarnessWindow).shareHarness.version);

test("a new bowl's preview goes up once: HEAD 404, render, Turnstile, PUT 201", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const stored = new Set<string>();
  const seen = await fakeImageApi(page, stored);
  await openHarness(page, harness, "fake");
  const key = imageKey(await version(page), CODE).replace(/\.jpg$/, "");

  // The stand-in only stores a 1200x630 JPEG under 200 KB that carries the test token.
  expect(await upload(page, BOWL)).toBe("stored");
  expect(seen).toEqual([
    { method: "HEAD", path: `/img/${key}.jpg`, status: 404 },
    { method: "PUT", path: `/api/img/${key}`, status: 201 },
  ]);
  // The token was asked for the img action, bound to this code.
  expect(await page.evaluate("window.__turnstile")).toEqual([
    { action: "img", cdata: CODE, sitekey: "1x00000000000000000000BB" },
  ]);

  // The same browser never asks again.
  expect(await upload(page, BOWL)).toBe("skipped");
  expect(seen).toHaveLength(2);

  // Another browser finds it stored with one HEAD, and uploads nothing.
  const other = await browser.newPage();
  const otherSeen = await fakeImageApi(other, stored);
  await openHarness(other, harness, "fake");
  expect(await upload(other, BOWL)).toBe("exists");
  expect(otherSeen).toEqual([{ method: "HEAD", path: `/img/${key}.jpg`, status: 200 }]);
  await other.close();
  expect(errors).toEqual([]);
});

test("an archetype's preview is seeded, so its upload is refused and never retried", async ({
  page,
}) => {
  const archetype = ARCHETYPES[0]?.bowl;
  if (!archetype) throw new Error("no archetype");
  await openHarness(page, harness, "fake");
  const key = imageKey(await version(page), encode(archetype));
  const seen = await fakeImageApi(page, new Set(), new Set([key]));
  expect(await upload(page, archetype)).toBe("denied");
  expect(seen.map((r) => `${r.method} ${String(r.status)}`)).toEqual(["HEAD 404", "PUT 403"]);
  expect(await upload(page, archetype)).toBe("skipped");
  expect(seen).toHaveLength(2);
});
