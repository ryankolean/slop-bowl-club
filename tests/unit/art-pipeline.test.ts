// @vitest-environment node
/// <reference types="node" />
// T55 (SUMMIT-548): the art pipeline and art:lint, proven on the brand guide's approved example
// art. The originals stay outside the repo, so each committed example WebP (already cut out) is
// set back on a flat painted ground and saved as an original PNG with its recorded metadata.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type Image = { w: number; h: number; data: Uint8ClampedArray };
type ImageApi = {
  readImage(path: string): Promise<Image>;
  encodePng(img: Image): Uint8Array;
  encodeWebp(img: Image, quality: number): Promise<Uint8Array>;
  blank(w: number, h: number): Image;
  composite(dst: Image, src: Image, x: number, y: number): void;
};
type CutoutApi = {
  cutout(img: Image, drop?: string[]): Image;
  REFERENCE_GROUND: number[];
};
type Ellipse = [number, number, number, number];
type VesselApi = {
  emptied(img: Image, rim: Ellipse): Image;
  surface(img: Image, area: Ellipse, w: number, h: number): Image;
  filled(vessel: Image, rim: Ellipse, food: Image): Image;
};
type Pick = {
  seed: number;
  round?: boolean;
  tilt?: number;
  rim?: Ellipse;
  empty?: boolean;
  drop?: string[];
};
type RunApi = {
  picksFromKits(out: string): Map<string, Pick>;
  runPipeline(a: {
    run: string;
    picks: Map<string, Pick>;
    out: string;
    vessels?: Record<string, { seed: number; rim: Ellipse; empty?: boolean }>;
    log?: (line: string) => void;
  }): Promise<void>;
};
type LintApi = { lintKits(kits: string): Promise<Map<string, string[]>> };

const repo = join(import.meta.dirname, "../..");
const examples = join(repo, "docs/brand/examples/art");
const load = async <T>(rel: string) =>
  (await import(/* @vite-ignore */ pathToFileURL(join(repo, rel)).href)) as T;

let image: ImageApi;
let cut: CutoutApi;
let pipeline: RunApi;
let lint: LintApi;
let vessels: VesselApi;

// Kit id -> the example it is staged from, and the pick.
const STAGED: Record<string, { from: string; pick: Pick }> = {
  "chicken-thigh": { from: "chicken-thigh", pick: { seed: 1 } },
  "rice-jasmine": { from: "base-rice", pick: { seed: 1 } },
  "s-gochujang": { from: "ramekin-gochujang", pick: { seed: 1 } },
  cup: { from: "sauce-cup", pick: { seed: 1, round: true } },
};

// A bowl seen from the drawn look's camera, drawn here: the committed examples predate it.
const RIM: Ellipse = [150, 110, 90, 48];
const VESSELS = { bowl: { seed: 1, rim: RIM, empty: true }, ramekin: { seed: 1, rim: RIM } };
function drawBowl(food: number[]): Image {
  const img = image.blank(300, 300);
  const [cx, cy, rx, ry] = RIM;
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const at = (k: number) => Math.hypot((x - cx) / (rx + k), (y - cy) / (ry + k));
      const drop = (y - cy) / 130;
      const side = y >= cy && drop <= 1 && Math.abs(x - cx) < (rx + 10) * (1 - drop * drop * 0.6);
      let rgb = cut.REFERENCE_GROUND;
      if (side || at(10) < 1) rgb = [246, 214, 172];
      if (at(10) < 1 && at(7) >= 1) rgb = [120, 70, 40];
      // The food sits below the lip, so the back wall shows above it.
      if (Math.hypot((x - cx) / (rx * 0.85), (y - cy - ry * 0.12) / (ry * 0.85)) < 1) rgb = food;
      img.data.set([rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0, 255], (y * img.w + x) * 4);
    }
  return img;
}
const pixel = (img: Image, x: number, y: number) => [
  ...img.data.slice((y * img.w + x) * 4, (y * img.w + x) * 4 + 4),
];

type Credit = {
  id: string;
  model: string;
  baseModel: string;
  quantize: number;
  steps: number;
  seed: number;
  width: number;
  height: number;
  prompt: string;
};

async function stage(run: string): Promise<void> {
  const credits = JSON.parse(readFileSync(join(examples, "credits.json"), "utf8")) as Credit[];
  for (const [id, { from, pick }] of Object.entries(STAGED)) {
    const art = await image.readImage(join(examples, `${from}.webp`));
    const margin = 48;
    const original = image.blank(art.w + 2 * margin, art.h + 2 * margin);
    const [r, g, b] = cut.REFERENCE_GROUND;
    for (let i = 0; i < original.w * original.h; i++)
      original.data.set([r ?? 0, g ?? 0, b ?? 0, 255], i * 4);
    image.composite(original, art, margin, margin);
    const c = credits.find((x) => x.id === from);
    if (!c) throw new Error(`no example credit for ${from}`);
    mkdirSync(join(run, id), { recursive: true });
    writeFileSync(join(run, id, `seed-${String(pick.seed)}.png`), image.encodePng(original));
    writeFileSync(
      join(run, id, `seed-${String(pick.seed)}.metadata.json`),
      JSON.stringify({
        model: c.model,
        base_model: c.baseModel,
        quantize: c.quantize,
        steps: c.steps,
        seed: pick.seed,
        width: c.width,
        height: c.height,
        prompt: c.prompt,
        created_at: "2026-12-07T16:16:49.296951",
      }),
    );
  }
  for (const id of ["bowl", "ramekin"]) {
    mkdirSync(join(run, id), { recursive: true });
    writeFileSync(join(run, id, "seed-1.png"), image.encodePng(drawBowl([250, 250, 250])));
  }
}

const alphaAt = (img: Image, x: number, y: number) => img.data[(y * img.w + x) * 4 + 3];
const corners = (img: Image) =>
  [
    [0, 0],
    [img.w - 1, 0],
    [0, img.h - 1],
    [img.w - 1, img.h - 1],
  ].map(([x, y]) => alphaAt(img, x ?? 0, y ?? 0));

function listFiles(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of readdirSync(dir))
    for (const f of readdirSync(join(dir, id)))
      out[`${id}/${f}`] = readFileSync(join(dir, id, f)).toString("base64");
  return out;
}

describe("T55 art pipeline on the approved example art", () => {
  let root = "";
  let run = "";
  let out = "";
  beforeAll(async () => {
    image = await load<ImageApi>("scripts/art/pipeline/image.mjs");
    cut = await load<CutoutApi>("scripts/art/pipeline/cutout.mjs");
    pipeline = await load<RunApi>("scripts/art/pipeline/run.mjs");
    lint = await load<LintApi>("scripts/art/lint.mjs");
    root = mkdtempSync(join(tmpdir(), "sbc-pipeline-"));
    run = join(root, "run");
    out = join(root, "kits");
    await stage(run);
    const picks = new Map(Object.entries(STAGED).map(([id, s]) => [id, s.pick]));
    await pipeline.runPipeline({ run, picks, out, vessels: VESSELS, log: () => undefined });
  }, 120_000);
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("writes one kit per pick that passes art:lint", async () => {
    expect(readdirSync(out).sort()).toEqual(Object.keys(STAGED).sort());
    expect(await lint.lintKits(out)).toEqual(new Map());
  });

  it("a topping kit is a hero and a portion cutout, each at 2x and 1x: no pile, pieces or atlas", async () => {
    expect(readdirSync(join(out, "chicken-thigh")).sort()).toEqual([
      "hero.webp",
      "hero@1x.webp",
      "kit.json",
      "portion.webp",
      "portion@1x.webp",
    ]);
    const portion = await image.readImage(join(out, "chicken-thigh/portion.webp"));
    expect(Math.max(portion.w, portion.h)).toBe(384);
    expect(corners(portion)).toEqual([0, 0, 0, 0]);
    expect(alphaAt(portion, portion.w >> 1, portion.h >> 1)).toBe(255);
    const hero = await image.readImage(join(out, "chicken-thigh/hero.webp"));
    // The card's art area is 4:3, so the hero is too and the food fills it.
    expect([hero.w, hero.h]).toEqual([320, 240]);
    // The card supplies the ground, so the hero is clear around the food.
    expect(corners(hero)).toEqual([0, 0, 0, 0]);
    expect(alphaAt(hero, 160, 120)).toBe(255);
  });

  it("squashes art painted from straight above and rests its last row on the food", async () => {
    const original = cut.cutout(await image.readImage(join(run, "chicken-thigh/seed-1.png")));
    const box = (img: Image) => {
      let [x0, y0, x1, y1] = [img.w, img.h, 0, 0];
      for (let y = 0; y < img.h; y++)
        for (let x = 0; x < img.w; x++)
          if ((alphaAt(img, x, y) ?? 0) > 127) {
            [x0, y0] = [Math.min(x0, x), Math.min(y0, y)];
            [x1, y1] = [Math.max(x1, x), Math.max(y1, y)];
          }
      return { ratio: (y1 - y0) / (x1 - x0), bottom: y1 };
    };
    const portion = await image.readImage(join(out, "chicken-thigh/portion.webp"));
    expect(box(portion).ratio / box(original).ratio).toBeCloseTo(0.8, 1);
    expect(box(portion).bottom).toBeGreaterThanOrEqual(portion.h - 4);
  });

  it("a base kit is its food surface alone plus a hero of a small filled bowl", async () => {
    expect(readdirSync(join(out, "rice-jasmine")).sort()).toEqual([
      "base.webp",
      "base@1x.webp",
      "hero.webp",
      "hero@1x.webp",
      "kit.json",
    ]);
    const base = await image.readImage(join(out, "rice-jasmine/base.webp"));
    expect([base.w, base.h]).toEqual([640, 344]);
    expect(corners(base)).toEqual([0, 0, 0, 0]);
    // White rice on a white glaze is the hardest cutout: the middle must stay solid.
    expect(alphaAt(base, base.w >> 1, base.h >> 1)).toBe(255);
    // The hero shows the bowl's outside wall under the rice, not only the rice.
    const hero = await image.readImage(join(out, "rice-jasmine/hero.webp"));
    expect(corners(hero)).toEqual([0, 0, 0, 0]);
    const [r = 0, , b = 0] = pixel(hero, 160, 180);
    expect(r - b).toBeGreaterThan(40);
    const kit = JSON.parse(readFileSync(join(out, "rice-jasmine/kit.json"), "utf8")) as {
      base?: unknown;
      portion?: unknown;
      dominant: string;
    };
    expect(kit.base).toBeDefined();
    expect(kit.portion).toBeUndefined();
  });

  it("the sidecar records model, quantization, steps, size, seed, full prompt and date", () => {
    const kit = JSON.parse(readFileSync(join(out, "chicken-thigh/kit.json"), "utf8")) as {
      credit: { prompt: string };
      generation: Record<string, unknown>;
    };
    expect(kit.generation).toMatchObject({
      model: "mflux-community/flux-1-schnell-mflux-q4",
      baseModel: "black-forest-labs/FLUX.1-schnell",
      quantize: 4,
      steps: 4,
      width: 768,
      height: 768,
      seed: 1,
      date: "2026-12-07",
      source: "chicken-thigh/seed-1.png",
      pipeline: { kind: "portion", tilt: 0.8 },
    });
    expect(kit.generation["prompt"]).toBe(kit.credit.prompt);
    expect(kit.credit.prompt).toMatch(/^One seared chicken thigh.*No cast shadow\.$/);
  });

  it("reruns from the recorded inputs alone and gives the same files", async () => {
    const before = listFiles(out);
    await pipeline.runPipeline({
      run,
      picks: pipeline.picksFromKits(out),
      out,
      vessels: VESSELS,
      log: () => undefined,
    });
    expect(listFiles(out)).toEqual(before);
  }, 120_000);

  it("fails with a clear message when a picked original is missing", () => {
    const picks = join(root, "picks.json");
    writeFileSync(picks, JSON.stringify({ tofu: 1 }));
    const r = spawnSync(
      process.execPath,
      [
        join(repo, "scripts/art/pipeline/run.mjs"),
        "--run",
        run,
        "--picks",
        picks,
        "--out",
        join(root, "none"),
      ],
      { encoding: "utf8" },
    );
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("tofu/seed-1.png is missing");
  });

  describe("art:lint", () => {
    const broken = () => {
      const dir = join(root, `broken-${String(Math.random()).slice(2)}`);
      cpSync(out, dir, { recursive: true });
      return dir;
    };

    it("rejects a kit with a pile or pieces file", async () => {
      const dir = broken();
      cpSync(join(dir, "chicken-thigh/portion.webp"), join(dir, "chicken-thigh/pile.webp"));
      const problems = await lint.lintKits(dir);
      expect(problems.get("chicken-thigh")).toContain("pile.webp does not belong in a portion kit");
    });

    it("rejects a generated kit without its generation record", async () => {
      const dir = broken();
      const path = join(dir, "chicken-thigh/kit.json");
      const kit = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
      delete kit["generation"];
      writeFileSync(path, JSON.stringify(kit));
      expect((await lint.lintKits(dir)).get("chicken-thigh")?.join("\n")).toContain(
        "needs kit.generation",
      );
    });

    it("rejects a file over its budget, a missing 1x twin and sizes that disagree", async () => {
      const dir = broken();
      const noise = image.blank(320, 320);
      for (let i = 0; i < noise.data.length; i++)
        noise.data[i] = i % 4 === 3 ? 255 : (i * 2654435761) % 251;
      writeFileSync(join(dir, "chicken-thigh/hero.webp"), await image.encodeWebp(noise, 100));
      unlinkSync(join(dir, "chicken-thigh/portion@1x.webp"));
      const path = join(dir, "rice-jasmine/kit.json");
      const kit = JSON.parse(readFileSync(path, "utf8")) as { base: { w: number } };
      kit.base.w += 2;
      writeFileSync(path, JSON.stringify(kit));
      const problems = await lint.lintKits(dir);
      const chicken = problems.get("chicken-thigh")?.join("\n") ?? "";
      expect(chicken).toMatch(/hero\.webp is [\d.]+ KB, over the 25 KB budget/);
      expect(chicken).toContain("portion@1x.webp is missing");
      expect(problems.get("rice-jasmine")?.join("\n")).toContain("kit.json says");
    });

    it("passes on the committed kits", async () => {
      const kits = join(repo, "src/art/kits");
      if (!existsSync(kits)) return;
      expect(await lint.lintKits(kits)).toEqual(new Map());
    });
  });
});

describe("T55 cutout, T65 vessels", () => {
  beforeAll(async () => {
    image = await load<ImageApi>("scripts/art/pipeline/image.mjs");
    cut = await load<CutoutApi>("scripts/art/pipeline/cutout.mjs");
    vessels = await load<VesselApi>("scripts/art/pipeline/vessel.mjs");
  });

  it("keeps pale food inside the brown outline solid and drops the ground", () => {
    // A cream ground, a brown ring, white inside: the case ML segmentation got wrong.
    const n = 200;
    const img = image.blank(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - 100, y - 100);
        const rgb = d < 60 ? [252, 251, 249] : d < 64 ? [110, 70, 40] : [244, 239, 229];
        img.data.set([...rgb, 255], (y * n + x) * 4);
      }
    const out = cut.cutout(img);
    expect(alphaAt(out, 100, 100)).toBe(255);
    expect(alphaAt(out, 140, 100)).toBe(255);
    expect(alphaAt(out, 5, 5)).toBe(0);
    expect(alphaAt(out, 100, 180)).toBe(0);
  });

  it("opens a paper gap the food closes in, and keeps the shine marks of the same color", () => {
    // An outlined onion ring on cream paper: a 40 px hole in the middle and a 6 px shine mark.
    const n = 200;
    const paper = [249, 239, 229];
    const img = image.blank(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - 100, y - 100);
        const shine = Math.hypot(x - 100, y - 45) < 3;
        const food = d < 80 && d >= 20;
        const line = food && (d >= 76 || d < 24);
        const rgb = line ? [160, 40, 60] : food && !shine ? [240, 110, 140] : paper;
        img.data.set([...rgb, 255], (y * n + x) * 4);
      }
    expect(alphaAt(cut.cutout(img), 100, 100), "closed in, so kept unless asked").toBe(255);
    const out = cut.cutout(img, ["#f9efe5"]);
    expect(alphaAt(out, 100, 100)).toBe(0);
    expect(alphaAt(out, 100, 45)).toBe(255);
    expect(alphaAt(out, 100, 150)).toBe(255);
  });

  it("keeps every piece of a multi-piece portion and drops only small strays", () => {
    // Four outlined squares (eggs, tuna cubes) and one small outlined dot (a stray drip).
    const n = 200;
    const img = image.blank(n, n);
    const boxes: [number, number, number][] = [
      [20, 20, 60],
      [120, 20, 60],
      [20, 120, 60],
      [120, 120, 60],
      [92, 92, 12],
    ];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let rgb = [244, 239, 229];
        for (const [bx, by, s] of boxes)
          if (x >= bx && x < bx + s && y >= by && y < by + s)
            rgb =
              x < bx + 3 || x >= bx + s - 3 || y < by + 3 || y >= by + s - 3
                ? [110, 70, 40]
                : [230, 120, 60];
        img.data.set([...rgb, 255], (y * n + x) * 4);
      }
    const out = cut.cutout(img);
    for (const [bx, by, s] of boxes.slice(0, 4))
      expect(alphaAt(out, bx + s / 2, by + s / 2)).toBe(255);
    expect(alphaAt(out, 98, 98)).toBe(0);
  });

  it("cuts away a recorded shadow color, also where food closes it in", () => {
    // An orange ring on the ground, its hole full of painted shadow.
    const n = 200;
    const img = image.blank(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - 100, y - 100);
        const rgb = d < 30 ? [186, 150, 120] : d < 70 ? [240, 130, 20] : [244, 239, 229];
        img.data.set([...rgb, 255], (y * n + x) * 4);
      }
    expect(alphaAt(cut.cutout(img), 100, 100)).toBe(255);
    const out = cut.cutout(img, ["#ba9678"]);
    expect(alphaAt(out, 100, 100)).toBe(0);
    expect(alphaAt(out, 150, 100)).toBe(255);
  });

  it("clears a painted bowl to bare glaze and leaves the outside alone", () => {
    const full = drawBowl([90, 160, 40]);
    const empty = vessels.emptied(full, RIM);
    for (const [x, y] of [
      [150, 110],
      [150, 75],
      [200, 110],
    ] as const) {
      const [r = 0, g = 0, b = 0] = pixel(empty, x, y);
      expect(r, `${String(x)},${String(y)}`).toBeGreaterThan(g);
      expect(g, `${String(x)},${String(y)}`).toBeGreaterThan(b);
    }
    expect(pixel(empty, 150, 200)).toEqual(pixel(full, 150, 200));
  });

  it("sets a food surface behind the front lip with the back wall showing", () => {
    const empty = cut.cutout(vessels.emptied(drawBowl([250, 250, 250]), RIM));
    const green = image.blank(64, 64);
    for (let i = 0; i < 64 * 64; i++) green.data.set([40, 160, 60, 255], i * 4);
    const food = vessels.surface(green, [32, 32, 32, 32], 640, 344);
    expect([food.w, food.h]).toEqual([640, 344]);
    expect(corners(food)).toEqual([0, 0, 0, 0]);
    const bowl = vessels.filled(empty, RIM, food);
    expect(pixel(bowl, 150, 110).slice(0, 3)).toEqual([40, 160, 60]);
    // Just inside the back of the rim is wall, and just past the front of it is lip.
    expect(pixel(bowl, 150, 65)).toEqual(pixel(empty, 150, 65));
    expect(pixel(bowl, 150, 162)).toEqual(pixel(empty, 150, 162));
  });
});
