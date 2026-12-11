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
  cutout(img: Image): Image;
  seamless(img: Image): Image;
  REFERENCE_GROUND: number[];
};
type Pick = { seed: number; round?: boolean };
type RunApi = {
  runPipeline(a: {
    run: string;
    picks: Map<string, Pick>;
    out: string;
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

// Kit id -> the example it is staged from, and the pick.
const STAGED: Record<string, { from: string; pick: Pick }> = {
  linen: { from: "linen", pick: { seed: 1 } },
  "chicken-thigh": { from: "chicken-thigh", pick: { seed: 1 } },
  "rice-jasmine": { from: "base-rice", pick: { seed: 1 } },
  "s-gochujang": { from: "ramekin-gochujang", pick: { seed: 1 } },
  cup: { from: "sauce-cup", pick: { seed: 1, round: true } },
};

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
    let original = art;
    if (from !== "linen") {
      const margin = 48;
      original = image.blank(art.w + 2 * margin, art.h + 2 * margin);
      const [r, g, b] = cut.REFERENCE_GROUND;
      for (let i = 0; i < original.w * original.h; i++)
        original.data.set([r ?? 0, g ?? 0, b ?? 0, 255], i * 4);
      image.composite(original, art, margin, margin);
    }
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
    await pipeline.runPipeline({ run, picks, out, log: () => undefined });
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
    expect([hero.w, hero.h]).toEqual([320, 320]);
    expect(corners(hero)).toEqual([255, 255, 255, 255]);
  });

  it("a base kit is its base-in-bowl cutout plus a hero cropped from inside the rim", async () => {
    expect(readdirSync(join(out, "rice-jasmine")).sort()).toEqual([
      "base.webp",
      "base@1x.webp",
      "hero.webp",
      "hero@1x.webp",
      "kit.json",
    ]);
    const base = await image.readImage(join(out, "rice-jasmine/base.webp"));
    expect(Math.max(base.w, base.h)).toBeLessThanOrEqual(640);
    expect(corners(base)).toEqual([0, 0, 0, 0]);
    // White rice on a white glaze is the hardest cutout: the middle must stay solid.
    expect(alphaAt(base, base.w >> 1, base.h >> 1)).toBe(255);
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
      pipeline: { kind: "portion" },
    });
    expect(kit.generation["prompt"]).toBe(kit.credit.prompt);
    expect(kit.credit.prompt).toMatch(/^One seared chicken thigh.*No cast shadow\.$/);
  });

  it("reruns from the recorded inputs alone and gives the same files", () => {
    const before = listFiles(out);
    const r = spawnSync(
      process.execPath,
      [join(repo, "scripts/art/pipeline/run.mjs"), "--rerun", "--run", run, "--out", out],
      { encoding: "utf8" },
    );
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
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

describe("T55 cutout and linen", () => {
  beforeAll(async () => {
    image = await load<ImageApi>("scripts/art/pipeline/image.mjs");
    cut = await load<CutoutApi>("scripts/art/pipeline/cutout.mjs");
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
    for (const [bx, by, s] of boxes.slice(0, 4)) expect(alphaAt(out, bx + s / 2, by + s / 2)).toBe(255);
    expect(alphaAt(out, 98, 98)).toBe(0);
  });

  it("makes a tile wrap: its opposite edges match as closely as neighbouring pixels", () => {
    const n = 128;
    const img = image.blank(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        // A gradient plus weave: wrapping it as-is shows a hard seam.
        const v = 60 + x / 2 + y / 2 + (x % 4 === 0 ? 20 : 0) + (y % 4 === 0 ? 15 : 0);
        img.data.set([v, v, v, 255], (y * n + x) * 4);
      }
    const tile = cut.seamless(img);
    const px = (t: Image, x: number, y: number) => t.data[(y * n + x) * 4] ?? 0;
    const seam = (t: Image, alongX: boolean) => {
      let s = 0;
      for (let i = 0; i < n; i++)
        s += alongX
          ? Math.abs(px(t, n - 1, i) - px(t, 0, i))
          : Math.abs(px(t, i, n - 1) - px(t, i, 0));
      return s / n;
    };
    // The largest step between two neighbouring columns (or rows) inside the image: a weave
    // line is as hard an edge as the wrap may show.
    const inner = (t: Image, alongX: boolean) => {
      let worst = 0;
      for (let k = 0; k < n - 1; k++) {
        let s = 0;
        for (let i = 0; i < n; i++)
          s += alongX
            ? Math.abs(px(t, k + 1, i) - px(t, k, i))
            : Math.abs(px(t, i, k + 1) - px(t, i, k));
        worst = Math.max(worst, s / n);
      }
      return worst;
    };
    expect(seam(img, true)).toBeGreaterThan(2 * inner(img, true));
    expect(seam(img, false)).toBeGreaterThan(2 * inner(img, false));
    expect(seam(tile, true)).toBeLessThanOrEqual(inner(tile, true) + 1);
    expect(seam(tile, false)).toBeLessThanOrEqual(inner(tile, false) + 1);
  });
});
