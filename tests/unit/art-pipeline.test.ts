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
type Gap = { at: [number, number]; drop: string };
type CutoutApi = {
  cutout(
    img: Image,
    marks?: {
      drop?: string[];
      open?: [number, number][];
      gaps?: Gap[];
      repaint?: boolean;
      opened?: (at: [number, number], px: number) => void;
    },
  ): Image;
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
  open?: [number, number][];
  crop?: [number, number, number, number];
  vessel?: { id: string; seed: number };
};
type RunApi = {
  picksFromKits(out: string): Map<string, Pick>;
  runPipeline(a: {
    run: string;
    picks: Map<string, Pick>;
    out: string;
    only?: string[];
    vessels?: Record<string, { seed: number; rim: Ellipse; empty?: boolean }>;
    log?: (line: string) => void;
  }): Promise<void>;
};
type KitApi = {
  buildKit(a: {
    id: string;
    original: Image;
    generation: Record<string, unknown> & { pipeline: Record<string, unknown> };
  }): Promise<{
    files: Map<string, Uint8Array>;
    sidecar: Record<string, unknown>;
    opened: { at: [number, number]; px: number }[];
  }>;
};
type LintApi = { lintKits(kits: string): Promise<Map<string, string[]>> };

const repo = join(import.meta.dirname, "../..");
const examples = join(repo, "tests/fixtures/art-pipeline");
const load = async <T>(rel: string) =>
  (await import(/* @vite-ignore */ pathToFileURL(join(repo, rel)).href)) as T;

let image: ImageApi;
let cut: CutoutApi;
let pipeline: RunApi;
let lint: LintApi;
let vessels: VesselApi;
let kits: KitApi;

// Kit id -> the example it is staged from, and the pick.
const STAGED: Record<string, { from: string; pick: Pick }> = {
  "chicken-thigh": { from: "chicken-thigh", pick: { seed: 1 } },
  "rice-jasmine": { from: "base-rice", pick: { seed: 1 } },
  "s-gochujang": { from: "ramekin-gochujang", pick: { seed: 1 } },
  cup: { from: "sauce-cup", pick: { seed: 1, round: true } },
};

const GENERATION = {
  model: "test-model",
  baseModel: "test-base",
  quantize: 4,
  steps: 4,
  width: 300,
  height: 300,
  seed: 1,
  prompt: "A drawing made by this test.",
  date: "2026-12-22",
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
/** An outlined onion ring on cream paper: a 40 px hole, and a 48 px highlight of the paper's color. */
function drawRing(n: number, [cx, cy]: [number, number]): Image {
  const img = image.blank(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - cx, y - cy);
      const shine = Math.hypot(x - cx, y - cy + 50) < 24;
      const food = d < 80 && d >= 20;
      const line = food && (d >= 76 || d < 24);
      const rgb = line ? [160, 40, 60] : food && !shine ? [240, 110, 140] : [249, 239, 229];
      img.data.set([...rgb, 255], (y * n + x) * 4);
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
    kits = await load<KitApi>("scripts/art/pipeline/kit.mjs");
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
    expect(box(portion).bottom).toBe(portion.h - 1);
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

  it("a kit set into the empty bowl or ramekin records which one", () => {
    const vesselOf = (id: string) =>
      (
        JSON.parse(readFileSync(join(out, id, "kit.json"), "utf8")) as {
          generation: { pipeline: Pick };
        }
      ).generation.pipeline.vessel;
    expect(vesselOf("rice-jasmine")).toEqual({ id: "bowl", seed: 1 });
    expect(vesselOf("s-gochujang")).toEqual({ id: "ramekin", seed: 1 });
    expect(vesselOf("chicken-thigh")).toBeUndefined();
  });

  it("stops a rerun when the vessel is not the one the kit was built with", async () => {
    await expect(
      pipeline.runPipeline({
        run,
        picks: pipeline.picksFromKits(out),
        out: join(root, "other-vessel"),
        only: ["s-gochujang"],
        vessels: { ...VESSELS, ramekin: { seed: 2, rim: RIM } },
        log: () => undefined,
      }),
    ).rejects.toThrow(/s-gochujang.*ramekin seed 1.*seed 2/);
  });

  it("builds the empty bowl at 960 px, within 80 KB", async () => {
    const { files, sidecar } = await kits.buildKit({
      id: "bowl",
      original: drawBowl([90, 160, 40]),
      generation: {
        ...GENERATION,
        source: "bowl/seed-1.png",
        pipeline: { kind: "bowl", rim: RIM, empty: true },
      },
    });
    const dir = join(root, "bowl-kit", "bowl");
    mkdirSync(dir, { recursive: true });
    for (const [name, bytes] of files) writeFileSync(join(dir, name), bytes);
    writeFileSync(join(dir, "kit.json"), JSON.stringify(sidecar));
    const hero = await image.readImage(join(dir, "hero.webp"));
    expect(Math.max(hero.w, hero.h)).toBe(960);
    expect(corners(hero)).toEqual([0, 0, 0, 0]);
    expect(files.get("hero.webp")?.length).toBeLessThanOrEqual(80 * 1024);
    expect(await lint.lintKits(join(root, "bowl-kit"))).toEqual(new Map());
  });

  it("reads a gap's place in original pixels, also when the pick has a crop", async () => {
    const original = drawRing(300, [150, 140]);
    const { files, opened } = await kits.buildKit({
      id: "onion-pickled",
      original,
      generation: {
        ...GENERATION,
        source: "onion-pickled/seed-1.png",
        pipeline: { kind: "portion", tilt: 1, crop: [40, 30, 260, 250], open: [[150, 140]] },
      },
    });
    expect(opened).toEqual([{ at: [150, 140], px: expect.any(Number) as number }]);
    const at = join(root, "ring.webp");
    writeFileSync(at, files.get("portion.webp") ?? new Uint8Array());
    const portion = await image.readImage(at);
    expect(alphaAt(portion, portion.w >> 1, portion.h >> 1)).toBe(0);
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

  it("the --rerun command rebuilds the same files from the kit records", () => {
    const dir = join(root, "rerun");
    cpSync(out, dir, { recursive: true });
    const before = listFiles(dir);
    const ids = ["chicken-thigh", "cup"];
    for (const id of ids)
      for (const f of readdirSync(join(dir, id)))
        if (f.endsWith(".webp")) writeFileSync(join(dir, id, f), "");
    const rerun = (...args: string[]) =>
      spawnSync(
        process.execPath,
        [join(repo, "scripts/art/pipeline/run.mjs"), "--rerun", "--out", dir, ...args],
        { encoding: "utf8" },
      );
    // No picks.json is staged, so only the records can say what to build.
    const r = rerun("--run", run, "--only", ids.join(","));
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(listFiles(dir)).toEqual(before);
    const lost = rerun("--run", join(root, "nowhere"), "--only", "cup");
    expect(lost.status).toBe(1);
    expect(lost.stderr).toContain("cup/seed-1.png is missing");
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

    const edited = async (id: string, edit: (pipeline: Record<string, unknown>) => void) => {
      const dir = broken();
      const path = join(dir, id, "kit.json");
      const kit = JSON.parse(readFileSync(path, "utf8")) as {
        generation: { pipeline: Record<string, unknown> };
      };
      edit(kit.generation.pipeline);
      writeFileSync(path, JSON.stringify(kit));
      return (await lint.lintKits(dir)).get(id)?.join("\n") ?? "";
    };

    it("rejects a portion without a tilt, and a tilt that is not above 0", async () => {
      expect(
        await edited("chicken-thigh", (p) => {
          delete p["tilt"];
        }),
      ).toContain("needs generation.pipeline.tilt");
      for (const tilt of [0, -1])
        expect(
          await edited("chicken-thigh", (p) => {
            p["tilt"] = tilt;
          }),
        ).toContain("tilt must be above 0");
    });

    it("rejects a sauce chip that does not say which ramekin it sits in", async () => {
      expect(
        await edited("s-gochujang", (p) => {
          delete p["vessel"];
        }),
      ).toContain("needs generation.pipeline.vessel");
    });

    it("rejects a bowl without its rim", async () => {
      const dir = broken();
      cpSync(join(dir, "cup"), join(dir, "bowl"), { recursive: true });
      const path = join(dir, "bowl/kit.json");
      const kit = JSON.parse(readFileSync(path, "utf8")) as {
        id: string;
        generation: { source: string; pipeline: unknown };
      };
      kit.id = "bowl";
      kit.generation.source = "bowl/seed-1.png";
      kit.generation.pipeline = { kind: "bowl" };
      writeFileSync(path, JSON.stringify(kit));
      expect((await lint.lintKits(dir)).get("bowl")).toEqual([
        "a bowl kit needs generation.pipeline.rim",
      ]);
    });

    it("rejects a portion whose last row is only a faint edge", async () => {
      const dir = broken();
      for (const name of ["portion.webp", "portion@1x.webp"]) {
        const path = join(dir, "chicken-thigh", name);
        const img = await image.readImage(path);
        for (let x = 0; x < img.w; x++) {
          const i = ((img.h - 1) * img.w + x) * 4 + 3;
          img.data[i] = Math.min(img.data[i] ?? 0, 14);
        }
        writeFileSync(path, await image.encodeWebp(img, 80));
      }
      const problems = (await lint.lintKits(dir)).get("chicken-thigh")?.join("\n") ?? "";
      expect(problems).toContain("portion.webp must end on a solid row");
      expect(problems).toContain("portion@1x.webp must end on a solid row");
    });

    it("the vessels on record are complete, and are the ones the committed kits used", () => {
      const record = JSON.parse(
        readFileSync(join(repo, "scripts/art/pipeline/vessels.json"), "utf8"),
      ) as Record<string, Record<string, unknown> & { seed: number }>;
      const kitsDir = join(repo, "src/art/kits");
      const generationOf = (id: string) =>
        (
          JSON.parse(readFileSync(join(kitsDir, id, "kit.json"), "utf8")) as {
            generation: Record<string, unknown> & { pipeline: Pick };
          }
        ).generation;
      const { pipeline: bowlPick, ...bowl } = generationOf("bowl");
      expect(record["bowl"]).toEqual({ ...bowl, rim: bowlPick.rim, empty: true });
      expect(Object.keys(record["ramekin"] ?? {}).sort()).toEqual(
        [...Object.keys(bowl), "rim", "tilt"].sort(),
      );
      let used = 0;
      for (const id of readdirSync(kitsDir)) {
        const { vessel } = generationOf(id).pipeline;
        if (!vessel) continue;
        used += 1;
        expect(vessel.seed, id).toBe(record[vessel.id]?.seed);
      }
      expect(used).toBe(47);
    });

    it("passes on the committed kits", async () => {
      const committed = join(repo, "src/art/kits");
      if (!existsSync(committed)) return;
      expect(await lint.lintKits(committed)).toEqual(new Map());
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

  it("opens a gap at its recorded place and keeps a larger highlight of the same color", () => {
    const img = drawRing(200, [100, 100]);
    expect(alphaAt(cut.cutout(img), 100, 100), "closed in, so kept unless marked").toBe(255);
    const out = cut.cutout(img, { open: [[95, 104]] });
    expect(alphaAt(out, 100, 100)).toBe(0);
    expect(alphaAt(out, 100, 84)).toBe(0);
    expect(alphaAt(out, 100, 50)).toBe(255);
    expect(alphaAt(out, 100, 150)).toBe(255);
  });

  it("opens a gap through its own color without touching food of that color elsewhere", () => {
    // A tan the food has at its rim too: as a `drop` it would let the border's fill eat the rim.
    const tan: [number, number, number] = [187, 137, 85];
    const img = drawRing(200, [100, 100]);
    for (let y = 0; y < 200; y++)
      for (let x = 0; x < 200; x++) {
        const d = Math.hypot(x - 100, y - 100);
        if (d < 17 || (d > 75 && d < 80)) img.data.set(tan, (y * 200 + x) * 4);
      }
    const solid = (c: Image) => c.data.filter((v, i) => i % 4 === 3 && v > 127).length;
    const whole = cut.cutout(img);
    const out = cut.cutout(img, { gaps: [{ at: [100, 100], drop: "#bb8955" }] });
    expect(alphaAt(out, 100, 100)).toBe(0);
    expect(alphaAt(out, 100, 23)).toBe(alphaAt(whole, 100, 23));
    expect(solid(whole) - solid(out)).toBeLessThan(Math.PI * 21 ** 2);
    expect(() => cut.cutout(img, { gaps: [{ at: [100, 100], drop: "#00ff00" }] })).toThrow(
      /\[100, 100\] is on food/,
    );
  });

  it("reports how much each place opened, so a wrong one can be noticed", () => {
    const img = drawRing(200, [100, 100]);
    const seen: [string, number][] = [];
    const opened = (at: [number, number], px: number) => seen.push([at.join(), px]);
    // The gap, the same gap again, and by mistake the shine mark, which has the ground's color.
    cut.cutout(img, {
      open: [
        [100, 100],
        [95, 104],
        [100, 50],
      ],
      opened,
    });
    expect(seen.map(([at]) => at)).toEqual(["100,100", "95,104", "100,50"]);
    const [gap = 0, again = 0, shine = 0] = seen.map(([, px]) => px);
    expect(gap).toBeGreaterThan(0);
    expect(again).toBe(0);
    expect(shine).toBeGreaterThan(gap);
  });

  it("refuses a place that is on food or outside the picture", () => {
    const img = drawRing(200, [100, 100]);
    expect(() => cut.cutout(img, { open: [[100, 150]] })).toThrow(/open \[100, 150\] is on food/);
    expect(() => cut.cutout(img, { open: [[100, 200]] })).toThrow(/open \[100, 200\] is outside/);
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

  it("leaves no pale rim where the paint blends into the paper", () => {
    // An orange disc whose edge fades into cream over 2 px, as the painter leaves it.
    const n = 120;
    const paper = [254, 248, 237];
    const orange = [240, 130, 20];
    const img = image.blank(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const t = Math.min(1, Math.max(0, (Math.hypot(x - 60, y - 60) - 40) / 2));
        const rgb = orange.map((v, c) => Math.round(v + ((paper[c] ?? 0) - v) * t));
        img.data.set([...rgb, 255], (y * n + x) * 4);
      }
    const palest = (art: Image) => {
      let blue = 0;
      for (let i = 0; i < n * n; i++)
        if ((art.data[i * 4 + 3] ?? 0) > 40) blue = Math.max(blue, art.data[i * 4 + 2] ?? 0);
      return blue;
    };
    expect(palest(cut.cutout(img))).toBeGreaterThan(120);
    const out = cut.cutout(img, { repaint: true });
    expect(palest(out)).toBeLessThan(80);
    expect(pixel(out, 60, 60)).toEqual([...orange, 255]);
  });

  it("keeps a fine outline whole when it repaints the rim", () => {
    // A 2 px brown line around orange food, with one blended pixel between line and paper.
    const n = 120;
    const img = image.blank(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - 60, y - 60);
        const rgb =
          d < 40
            ? [240, 130, 20]
            : d < 42
              ? [110, 60, 30]
              : d < 43
                ? [200, 170, 150]
                : [254, 248, 237];
        img.data.set([...rgb, 255], (y * n + x) * 4);
      }
    const out = cut.cutout(img, { repaint: true });
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const [r = 0, , , a = 0] = pixel(out, x, y);
        if (Math.hypot(x - 60, y - 60) >= 40 && a > 10)
          expect(r, `${String(x)},${String(y)}`).toBe(110);
      }
    expect(pixel(out, 60, 22)).toEqual([240, 130, 20, 255]);
  });

  it("cuts a recorded shadow color only where the ground or an opened gap reaches it", () => {
    // An orange ring with painted shadow outside its lower edge, a hole that is part shadow and
    // part paper, and a patch of food in the shadow's own color.
    const n = 200;
    const img = image.blank(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - 100, y - 100);
        const patch = Math.hypot(x - 100, y - 50) < 12;
        const shade = [186, 150, 120];
        const paper = [244, 239, 229];
        const rgb =
          d < 30 ? (x < 100 ? shade : paper) : d < 70 ? (patch ? shade : [240, 130, 20]) : paper;
        const cast = d >= 70 && Math.hypot(x - 100, y - 108) < 70;
        img.data.set([...(cast ? shade : rgb), 255], (y * n + x) * 4);
      }
    expect(alphaAt(cut.cutout(img), 100, 172)).toBe(255);
    const out = cut.cutout(img, { drop: ["#ba9678"], open: [[85, 100]] });
    expect(alphaAt(out, 100, 172)).toBe(0);
    expect(alphaAt(out, 85, 100)).toBe(0);
    expect(alphaAt(out, 115, 100)).toBe(0);
    expect(alphaAt(out, 100, 50)).toBe(255);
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
