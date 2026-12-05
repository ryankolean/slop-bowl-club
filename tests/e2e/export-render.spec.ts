import { expect, test, type Page } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";

// T35 export render in a real browser (spec: Sharing > Export render, Image cards; C6). Nothing in
// the app calls the export yet (T36 wires it), so the spec serves a harness page
// (tests/e2e/export/) from its own Vite dev server. The live bowl comes from the app server's
// fixture route, for the end-state comparison.

type Geometry = Record<string, { item: string | null; parts: { part: string; m: number[] }[] }>;
type Card = { ms: number; type: string; w: number; h: number; bytes: number };
type Diff = { length: number; differing: number };
type Harness = {
  cardBowlVsOneShot: (kind: "story" | "square", bowl: unknown) => Promise<Diff>;
  layersVsOneShot: (kind: "story" | "square", bowl: unknown) => Promise<Diff & { layers: number }>;
  layerRepeats: (kind: "story" | "square", bowl: unknown, times: number) => Promise<number[]>;
  card: (kind: "story" | "square" | "preview", bowl: unknown) => Promise<Card>;
  paint: (bowl: unknown) => Promise<{ allData: boolean; inlined: number[]; linked: number[] }>;
  replay: (bowl: unknown) => { before: Geometry; mid: Geometry; after: Geometry; seconds: number };
  fixtureGeometry: (id: string) => Geometry;
};
type HarnessWindow = { exportHarness: Harness };

// Each C6 layer's drawn parts as matrices in the bowl's viewBox units, plus their final opacity.
// A string, so the app page and the harness page run the same measuring code.
const GEOMETRY = `window.__exportGeometry = (root) => {
  const inv = root.getScreenCTM().inverse();
  const out = {};
  for (const layer of root.querySelectorAll("[data-layer]")) {
    if (layer.getAttribute("data-leaving") === "true") continue;
    const parts = [];
    const sel = '[data-part="pile-scale"], [data-part="pile-image"], [data-part="piece"], [data-part="color"]';
    for (const el of layer.querySelectorAll(sel)) {
      const m = inv.multiply(el.getScreenCTM());
      let op = 1;
      for (let n = el; n && n !== root; n = n.parentElement) op *= Number(getComputedStyle(n).opacity);
      const r = (v) => Math.round(v * 100) / 100;
      parts.push({ part: el.getAttribute("data-part"), m: [m.a, m.b, m.c, m.d, m.e, m.f, op].map(r) });
    }
    out[layer.getAttribute("data-layer")] = { item: layer.getAttribute("data-item"), parts };
  }
  return out;
};`;

const FULL = {
  base: [
    { id: "rice-jasmine", portion: "regular" },
    { id: "quinoa", portion: "light" },
  ],
  protein: [
    { id: "chicken-thigh", portion: "extra" },
    { id: "tofu", portion: "regular" },
  ],
  veg: [
    { id: "broccoli", portion: "light" },
    { id: "corn", portion: "regular" },
    { id: "edamame", portion: "regular" },
    { id: "kimchi", portion: "regular" },
  ],
  sauces: [
    ["s-kewpie", "s-sriracha", "s-lime"],
    ["s-soy", "s-ginger"],
  ],
};

let server: ViteDevServer;
let harness = "";

test.beforeAll(async () => {
  server = await createServer({
    logLevel: "error",
    server: { host: "127.0.0.1", port: 5190, strictPort: false },
    // No dependency discovery: a mid-test optimize would reload the page.
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error("no harness url");
  harness = new URL("tests/e2e/export/harness.html", url).href;
});

test.afterAll(async () => {
  await server.close();
});

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function openHarness(page: Page) {
  await page.addInitScript({ content: GEOMETRY });
  await page.goto(harness);
  await page.waitForFunction("window.exportHarnessReady === true");
}

function card(page: Page, kind: "story" | "square" | "preview") {
  return page.evaluate(
    ([k, b]) => (globalThis as unknown as HarnessWindow).exportHarness.card(k, b),
    [kind, FULL] as const,
  );
}

test("renders the story card as a 1080x1920 PNG in 2 s or less", async ({ page }) => {
  const errors = trackErrors(page);
  await openHarness(page);
  const r = await card(page, "story");
  console.log(`story card rendered in ${r.ms.toFixed(0)} ms`);
  expect(r).toMatchObject({ type: "image/png", w: 1080, h: 1920 });
  expect(r.ms).toBeLessThanOrEqual(2000);
  expect(errors).toEqual([]);
});

test("renders the square card as PNG and the link preview as a JPEG under the upload cap", async ({
  page,
}) => {
  await openHarness(page);
  expect(await card(page, "square")).toMatchObject({ type: "image/png", w: 1080, h: 1080 });
  const preview = await card(page, "preview");
  expect(preview).toMatchObject({ type: "image/jpeg", w: 1200, h: 630 });
  expect(preview.bytes).toBeLessThanOrEqual(200 * 1024);
});

// T35b: cards draw the bowl one layer per task, so no frame rasterizes every photo at once. The
// pixels must be exactly those of the one-shot draw cards used before, in the same engine.
for (const kind of ["story", "square"] as const) {
  test(`draws the ${kind} card's bowl in layers with the one-shot draw's exact pixels`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await openHarness(page);
    const card = await page.evaluate(
      ([k, b]) => (globalThis as unknown as HarnessWindow).exportHarness.cardBowlVsOneShot(k, b),
      [kind, FULL] as const,
    );
    const stepped = await page.evaluate(
      ([k, b]) => (globalThis as unknown as HarnessWindow).exportHarness.layersVsOneShot(k, b),
      [kind, FULL] as const,
    );
    const side = kind === "story" ? 936 : 560;
    expect(card).toEqual({ length: side * side * 4, differing: 0 });
    expect(stepped).toEqual({ layers: 13, length: side * side * 4, differing: 0 });
    expect(errors).toEqual([]);
  });
}

// T35c: WebKit backed some canvases with the GPU and some not, and rasterized the same layer a few
// pixels apart on each, so the exact-pixel tests above failed on some runs. Export canvases are
// kept in memory, so every draw of a layer gives the same pixels, in both engines.
for (const kind of ["story", "square"] as const) {
  test(`draws each layer of the ${kind} card's bowl to the same pixels every time`, async ({
    page,
  }) => {
    await openHarness(page);
    const changed = await page.evaluate(
      ([k, b]) => (globalThis as unknown as HarnessWindow).exportHarness.layerRepeats(k, b, 8),
      [kind, FULL] as const,
    );
    expect(changed).toEqual(Array.from({ length: 13 }, () => 0));
  });
}

test("paints its photos from data URIs, where linked photos stay blank", async ({ page }) => {
  await openHarness(page);
  const r = await page.evaluate(
    (b) => (globalThis as unknown as HarnessWindow).exportHarness.paint(b),
    FULL,
  );
  expect(r.allData).toBe(true);
  expect(r.inlined).toEqual([255, 255]);
  // An SVG drawn as an image never fetches a linked photo: the linen corner stays empty.
  expect(r.linked[1]).toBe(0);
});

test("the export copy's replay ends exactly on the copy's static end state", async ({ page }) => {
  await openHarness(page);
  const r = await page.evaluate(
    (b) => (globalThis as unknown as HarnessWindow).exportHarness.replay(b),
    FULL,
  );
  expect(Object.keys(r.before)).toHaveLength(13);
  expect(r.seconds).toBeGreaterThan(1);
  expect(r.seconds).toBeLessThanOrEqual(4);
  expect(r.mid).not.toEqual(r.before);
  expect(r.after).toEqual(r.before);
});

test("the export copy matches the live w18 bowl's end state", async ({ page }) => {
  const errors = trackErrors(page);
  await page.addInitScript({ content: GEOMETRY });
  await page.goto("/dev/fixture/w18");
  await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
  // w18 renders through the app (T30e), whose Build page is lazy: the fixture turns ready before the
  // bowl mounts, and page.evaluate does not wait. Measure once the bowl and its seeded popover show.
  await expect(page.getByTestId("bowl-svg")).toBeVisible();
  await expect(page.getByTestId("bowl-popover-chicken-thigh")).toBeVisible();
  const live = await page.evaluate<Geometry>(
    `window.__exportGeometry(document.querySelector('[data-testid="bowl-svg"]'))`,
  );
  await openHarness(page);
  const copy = await page.evaluate(() =>
    (globalThis as unknown as HarnessWindow).exportHarness.fixtureGeometry("w18"),
  );
  expect(Object.keys(live)).toContain("wedge-2");
  expect(Object.keys(copy)).toEqual(Object.keys(live));
  expect(copy).toEqual(live);
  expect(errors).toEqual([]);
});

// T35C-DIAG (scratch, removed before merge)
type DiagWindow = { exportHarness: { diag: (...a: unknown[]) => Promise<unknown> } };
test.describe("t35c diag", () => {
  test.describe.configure({ retries: 0, timeout: 300_000 });
  for (let r = 0; r < 3; r++) {
    test(`t35c diag ${String(r)}`, async ({ page }, info) => {
      const fs = await import("node:fs");
      let cpu: string;
      try {
        const t = fs.readFileSync("/proc/cpuinfo", "utf8");
        cpu =
          (/model name\s*:\s*(.*)/.exec(t)?.[1] ?? "?") +
          (t.includes("avx512f") ? " avx512" : "") +
          (t.includes(" avx2") ? " avx2" : "");
      } catch {
        cpu = "no-proc";
      }
      await openHarness(page);
      const res: unknown[] = [];
      for (const mode of ["", "C"]) {
        for (const kind of ["story", "square"] as const) {
          for (const order of [
            ["L", "O"],
            ["O", "L"],
          ]) {
            res.push(
              await page.evaluate(
                ([k, b, o, m]) =>
                  (globalThis as unknown as DiagWindow).exportHarness.diag(k, b, o, m),
                [kind, FULL, order, mode] as const,
              ),
            );
          }
        }
      }
      console.log(
        `T35CDIAG ${info.project.name} r${String(r)} cpu=${cpu}\n${JSON.stringify(res, null, 1)}`,
      );
    });
  }
});

// T35C-DIAG (scratch, removed before merge)
type HashWindow = { exportHarness: { cardHash: (...a: unknown[]) => Promise<string> } };
test("t35c card hashes", async ({ page }, info) => {
  await openHarness(page);
  const out: string[] = [];
  for (const kind of ["story", "square", "preview", "story", "square", "preview"]) {
    out.push(
      await page.evaluate(
        ([k, b]) => (globalThis as unknown as HashWindow).exportHarness.cardHash(k, b),
        [kind, FULL] as const,
      ),
    );
  }
  console.log(`T35CHASH ${info.project.name} ${out.join(" ")}`);
});
