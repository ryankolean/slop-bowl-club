import { expect, test, type Page } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";

// T35 export render in a real browser (spec: Sharing > Export render, Image cards; C6). Nothing in
// the app calls the export yet (T36 wires it), so the spec serves a harness page
// (tests/e2e/export/) from its own Vite dev server. The live bowl comes from the app server's
// fixture route, for the end-state comparison.

type Geometry = Record<string, { item: string | null; parts: { part: string; m: number[] }[] }>;
type Card = { ms: number; type: string; w: number; h: number; bytes: number };
type Diff = { length: number; differing: number };
type Apart = { t: number | null; off: number };
type Harness = {
  videoVsBrowser: (bowl: unknown, times: (number | null)[]) => Promise<Apart[]>;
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
    const sel = '[data-part="pose"], [data-part="base-image"], [data-part="portion-image"], [data-look]';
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
  expect(r.inlined[0]).toBe(255);
  expect(r.inlined[1]).toBe(255);
  // An SVG drawn as an image never fetches a linked photo: the bowl's wall stays empty.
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

// T70: the video draws its frames itself, so its bowl is held to the browser's own drawing of the same
// copy. The tolerance is the visual suite's share of pixels (playwright.config.ts). Chromium only:
// WebKit draws a base's grain differently on a canvas than in an SVG (0.4 to 2.3% of pixels), which
// would hide what this looks for. The drawer's clips and order are engine-free (video-frames.test.ts).
const VIDEO_TOLERANCE = 0.002;
const ONE_BASE = { ...FULL, base: FULL.base.slice(0, 1) };
// One topping rests right on the seam, so the strip over its foot is half of each base.
const ON_SEAM = {
  ...FULL,
  protein: [{ id: "chicken-thigh", portion: "extra" }],
  veg: [],
};

async function expectVideoMatches(page: Page, browserName: string, times: (number | null)[]) {
  if (browserName !== "chromium") {
    test.info().annotations.push({
      type: "not checked",
      description: `video pixels are compared on Chromium only: ${browserName} draws a base's grain differently on a canvas than in an SVG`,
    });
    return;
  }
  await openHarness(page);
  for (const bowl of [ONE_BASE, FULL, ON_SEAM]) {
    const frames = await page.evaluate(
      ([b, t]) => (globalThis as unknown as HarnessWindow).exportHarness.videoVsBrowser(b, [...t]),
      [bowl, times] as const,
    );
    expect(frames).toHaveLength(times.length);
    for (const f of frames) {
      const toppings = bowl.protein.length + bowl.veg.length;
      const at = `${String(bowl.base.length)} base(s), ${String(toppings)} topping(s) at ${f.t === null ? "the end" : String(f.t)}`;
      console.log(`video frame, ${at}: ${(f.off * 100).toFixed(3)}% of pixels off`);
      expect.soft(f.off, at).toBeLessThanOrEqual(VIDEO_TOLERANCE);
    }
  }
}

test("a video end frame matches the static bowl", async ({ page, browserName }) => {
  await expectVideoMatches(page, browserName, [null]);
});

test("video frames match the browser's drawing of the bowl all through the replay", async ({
  page,
  browserName,
}) => {
  const times = [0.03, 0.08, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95];
  await expectVideoMatches(page, browserName, times);
});

// T73: a sauce arrives in a video frame as it does in the bowl on the page. The checks above count the whole
// bowl's pixels, where a missing highlight is lost; this holds each part of the sauce to its own paint.
type SauceFrame = { moment: number; parts: Record<string, { ink: number; wrong: number }> };
const SAUCE_TOLERANCE = 0.05;
const SAUCES = [
  { look: "zigzag", id: "s-kewpie", parts: ["body", "highlight"] },
  { look: "mound", id: "s-yogurt", parts: ["body", "highlight"] },
  { look: "blanket", id: "s-tahini", parts: ["body", "drips", "pool", "highlight"] },
  { look: "glaze", id: "s-honey-base", parts: ["body", "drips", "pool", "highlight"] },
  { look: "wet", id: "s-soy", parts: ["body", "drips", "pool", "highlight"] },
] as const;

for (const { look, id, parts: drawn } of SAUCES) {
  test(`a ${look} sauce in video frames is the live bowl's, as it is poured and at the end`, async ({
    page,
  }) => {
    await openHarness(page);
    const bowl = { ...ON_SEAM, base: ONE_BASE.base, sauces: [[id]] };
    const moments = [0.1, 0.25, 0.5, 0.75, 0.9, 1];
    const frames = await page.evaluate<SauceFrame[]>(
      `import("/tests/e2e/export/sauce-frames.js").then((m) =>
        m.sauceFrames(${JSON.stringify(bowl)}, ${JSON.stringify(moments)}))`,
    );
    expect(frames.map((f) => f.moment)).toEqual(moments);
    // The share of the pour at which each part first shows.
    const first = new Map<string, number>();
    for (const { moment, parts } of frames) {
      expect(Object.keys(parts)).toEqual(expect.arrayContaining(["sauce", ...drawn]));
      for (const [part, { ink, wrong }] of Object.entries(parts)) {
        const at = `${id} ${part}, ${String(moment * 100)}% in`;
        console.log(`${at}: ${(wrong * 100).toFixed(2)}% wrong, ink ${String(ink)}`);
        // Under a thousandth of the sauce is the soft edge where two parts overlap, not a part that shows.
        if (ink > 0.001 * (parts["sauce"]?.ink ?? 0) && !first.has(part)) first.set(part, moment);
        expect.soft(wrong, at).toBeLessThanOrEqual(SAUCE_TOLERANCE);
      }
    }
    const from = (part: string) => first.get(part) ?? Infinity;
    expect(from("sauce"), "it shows from the start").toBe(0.1);
    for (const part of drawn) expect(from(part), `${part} shows`).toBeLessThanOrEqual(1);
    // Nothing shows before the sauce that feeds it.
    expect(from("body")).toBe(0.1);
    if (look === "blanket" || look === "glaze") {
      expect(from("drips")).toBeGreaterThan(from("body"));
      expect(from("pool")).toBeGreaterThan(from("drips"));
    }
    if (look === "wet") expect(from("pool")).toBeGreaterThan(from("body"));
  });
}

// T74: a pour is drawn with masks, copies and a stream, and then hands over to the static drawing.
const RESTS = {
  "a topping in the middle": { protein: ["chicken-thigh"], veg: [] },
  "a topping on the right": { protein: ["tofu"], veg: ["corn"] },
  "a full bowl": { protein: ["chicken-thigh", "tofu"], veg: ["broccoli", "corn", "kimchi"] },
  "the base alone": { protein: [], veg: [] },
};
for (const { look, id } of SAUCES) {
  test(`a ${look} pour ends without a jump, wherever it lies`, async ({ page }) => {
    await openHarness(page);
    const picks = (ids: string[]) => ids.map((pick) => ({ id: pick, portion: "regular" }));
    for (const [where, { protein, veg }] of Object.entries(RESTS)) {
      const bowl = {
        base: ONE_BASE.base,
        protein: picks(protein),
        veg: picks(veg),
        sauces: [[id]],
      };
      const r = await page.evaluate<{ pouring: boolean; ink: number; wrong: number }>(
        `import("/tests/e2e/export/sauce-frames.js").then((m) => m.sauceLands(${JSON.stringify(bowl)}))`,
      );
      console.log(`${look} on ${where}: ${(r.wrong * 100).toFixed(2)}% still moves`);
      // A mound lands whole layers, so its pour adds nothing to the drawing.
      expect(r.pouring, "still pouring").toBe(look !== "mound");
      expect(r.ink).toBeGreaterThan(0);
      expect.soft(r.wrong, where).toBeLessThanOrEqual(0.02);
    }
  });
}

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
  // The fixture route draws placeholders, and a sauce is placed by its topping's shape (T73).
  await page.evaluate(`import("/src/art/placement.ts").then((m) => m.setArtMode("placeholder"))`);
  const copy = await page.evaluate(() =>
    (globalThis as unknown as HarnessWindow).exportHarness.fixtureGeometry("w18"),
  );
  expect(Object.keys(live)).toContain("wedge-2");
  expect(Object.keys(copy)).toEqual(Object.keys(live));
  expect(copy).toEqual(live);
  expect(errors).toEqual([]);
});
