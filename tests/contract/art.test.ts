/// <reference types="node" />
// Contract C6 (docs/factory/contracts.md). The manifest tests build a throwaway copy of src/art
// with `--root`, so they never write into the real tree.
// Placement tests use contractIt: expected to fail while placement.ts is the T10 stub, and
// required to pass once T24 deletes `__STUB__`.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import * as placement from "../../src/art/placement.ts";
import { manifest } from "../../src/art/manifest.ts";
import { contractIt } from "./helpers.ts";
import { portionBox, restShadow } from "../../src/art/geometry.ts";
import { BOWL, CAMERA, RING, SHARED_ART_IDS } from "../../src/art/types.ts";
import type { Manifest, Spot } from "../../src/art/types.ts";
import schema from "../../src/art/kit.schema.json";

const repo = join(import.meta.dirname, "../..");
const script = join(repo, "scripts/art/build-manifest.mjs");
const GENERATED = new Set(["manifest.ts", "credits.json", "version.ts"]);

// A copy of src/art as a clean clone has it before any kit lands: no generated files, no kits.
function cleanArtTree(): string {
  const root = mkdtempSync(join(tmpdir(), "sbc-art-"));
  cpSync(join(repo, "src/art"), join(root, "src/art"), {
    recursive: true,
    filter: (src) => {
      const rel = src.slice(join(repo, "src/art").length + 1);
      return !GENERATED.has(rel) && rel !== "kits" && !rel.startsWith("kits/");
    },
  });
  return root;
}

function build(root: string): { status: number | null; stderr: string } {
  const r = spawnSync(process.execPath, [script, "--root", root], { encoding: "utf8" });
  return { status: r.status, stderr: r.stderr };
}

function artVersion(root: string): string {
  execFileSync(process.execPath, [script, "--root", root]);
  const m = /ART_VERSION: string = "([^"]*)"/.exec(
    readFileSync(join(root, "src/art/version.ts"), "utf8"),
  );
  return m?.[1] ?? "";
}

let loads = 0;
async function loadManifest(root: string): Promise<Manifest> {
  // A fresh query per load, so each rebuild is imported anew (Vite strips `?t=`).
  loads += 1;
  const url = `${pathToFileURL(join(root, "src/art/manifest.ts")).href}?load=${String(loads)}`;
  const mod = (await import(/* @vite-ignore */ url)) as { manifest: Manifest };
  return mod.manifest;
}

function writeKit(root: string, id: string, kit: unknown, images = ["hero.webp"]): void {
  const dir = join(root, "src/art/kits", id);
  for (const name of images) cpSync(join(root, "src/art/placeholders/tofu.webp"), join(dir, name));
  writeFileSync(join(dir, "kit.json"), JSON.stringify(kit, null, 2));
}

const PROMPT = "Five crispy fried tofu slabs laid in a neat overlapping row.";
const generation = {
  model: "mflux-community/flux-1-schnell-mflux-q4",
  baseModel: "black-forest-labs/FLUX.1-schnell",
  quantize: 4,
  steps: 4,
  width: 768,
  height: 768,
  seed: 1,
  prompt: PROMPT,
  date: "2026-12-07",
  source: "tofu/seed-1.png",
  pipeline: { kind: "portion" },
};
const tofuKit = {
  id: "tofu",
  placeholder: false,
  hero: { w: 640, h: 640 },
  dominant: "#e9dcc0",
  credit: { kind: "generated", source: "FLUX.1-schnell", license: "Apache-2.0", prompt: PROMPT },
  generation,
};

describe("C6 manifest from a clean clone", () => {
  let root = "";
  beforeAll(() => {
    root = cleanArtTree();
  });
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("has a placeholder for all 39 ingredients, 39 sauce components and the shared ids", async () => {
    expect(build(root).status).toBe(0);
    const built = await loadManifest(root);
    const placeholders = join(root, "src/art/placeholders");
    // The linen placeholder left SHARED_ART_IDS with T62; its file and manifest entry go with T65,
    // which drops it from this list.
    const shared: readonly string[] = [...SHARED_ART_IDS, "linen"];
    const ingredients = readdirSync(placeholders)
      .filter((f) => f.endsWith(".webp"))
      .map((f) => f.slice(0, -".webp".length))
      .filter((id) => !shared.includes(id));
    const components = readdirSync(join(placeholders, "sauces"))
      .filter((f) => f.endsWith(".svg"))
      .map((f) => f.slice(0, -".svg".length));

    expect(ingredients).toHaveLength(39);
    expect(components).toHaveLength(39);
    const expected = [...ingredients, ...components, ...shared].sort();
    expect(Object.keys(built).sort()).toEqual(expected);
    for (const id of expected) {
      const entry = built[id];
      expect(entry?.id).toBe(id);
      expect(entry?.placeholder).toBe(true);
      expect(entry?.hero.src).not.toBe("");
      expect(entry?.hero.w).toBeGreaterThan(0);
      expect(entry?.hero.h).toBeGreaterThan(0);
      expect(entry?.dominant).toMatch(/^#[0-9a-f]{6}$/);
      expect(entry?.portion).toBeUndefined();
      expect(entry?.base).toBeUndefined();
      expect(Object.keys(entry ?? {}).sort()).toEqual([
        "credit",
        "dominant",
        "hero",
        "id",
        "placeholder",
      ]);
    }
    expect(built["tofu"]?.hero).toMatchObject({ w: 640, h: 640 });
    expect(built["s-soy"]?.hero).toMatchObject({ w: 320, h: 320 });
  });

  it("writes a credit for every manifest id", async () => {
    expect(build(root).status).toBe(0);
    const built = await loadManifest(root);
    const credits = JSON.parse(readFileSync(join(root, "src/art/credits.json"), "utf8")) as {
      id: string;
      source: string;
      license: string;
      placeholder: boolean;
    }[];
    expect(credits.map((c) => c.id).sort()).toEqual(Object.keys(built).sort());
    for (const c of credits) {
      expect(c.source).not.toBe("");
      expect(c.license).not.toBe("");
      expect(c.placeholder).toBe(true);
    }
  });

  it("ART_VERSION is 8 hex characters and the same on every rerun", () => {
    const first = artVersion(root);
    expect(first).toMatch(/^[0-9a-f]{8}$/);
    expect(artVersion(root)).toBe(first);
  });

  it("touching a temporary kit file changes ART_VERSION, and the kit replaces the placeholder", async () => {
    const before = artVersion(root);
    try {
      writeKit(root, "tofu", tofuKit);
      const withKit = artVersion(root);
      expect(withKit).not.toBe(before);
      const built = await loadManifest(root);
      expect(built["tofu"]).toMatchObject({ placeholder: false, dominant: "#e9dcc0" });
      expect(built["tofu"]?.hero.src).toContain("kits/tofu/hero.webp");

      writeKit(root, "tofu", { ...tofuKit, dominant: "#e9dcc1" });
      expect(artVersion(root)).not.toBe(withKit);
    } finally {
      rmSync(join(root, "src/art/kits"), { recursive: true, force: true });
    }
    expect(artVersion(root)).toBe(before);
  });

  it("an invalid kit sidecar fails the build and names the file", () => {
    try {
      writeKit(root, "tofu", { ...tofuKit, credit: { kind: "stock" } });
      const r = build(root);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toContain("kits/tofu/kit.json");
    } finally {
      rmSync(join(root, "src/art/kits"), { recursive: true, force: true });
    }
  });

  it("a topping kit adds its portion cutout and nothing else", async () => {
    try {
      writeKit(root, "tofu", { ...tofuKit, portion: { w: 384, h: 300 } }, [
        "hero.webp",
        "portion.webp",
      ]);
      expect(build(root).status).toBe(0);
      const tofu = (await loadManifest(root))["tofu"];
      expect(tofu?.portion).toMatchObject({ w: 384, h: 300 });
      expect(tofu?.portion?.src).toContain("kits/tofu/portion.webp");
      expect(tofu?.base).toBeUndefined();
      expect(Object.keys(tofu ?? {})).not.toContain("pile");
      expect(Object.keys(tofu ?? {})).not.toContain("pieces");
    } finally {
      rmSync(join(root, "src/art/kits"), { recursive: true, force: true });
    }
  });

  it("a base kit adds its base-in-bowl image and no portion", async () => {
    const base = { ...tofuKit, id: "rice-jasmine", base: { w: 640, h: 640 } };
    try {
      writeKit(root, "rice-jasmine", base, ["hero.webp", "base.webp"]);
      expect(build(root).status).toBe(0);
      const rice = (await loadManifest(root))["rice-jasmine"];
      expect(rice?.base?.src).toContain("kits/rice-jasmine/base.webp");
      expect(rice?.portion).toBeUndefined();
      expect(Object.keys(rice ?? {})).not.toContain("pile");
    } finally {
      rmSync(join(root, "src/art/kits"), { recursive: true, force: true });
    }
  });

  it("a kit with a missing image, both a portion and a base, or a pile fails", () => {
    const bad: [unknown, string[], string][] = [
      [{ ...tofuKit, portion: { w: 384, h: 384 } }, ["hero.webp"], "portion.webp is missing"],
      [
        { ...tofuKit, portion: { w: 384, h: 384 }, base: { w: 640, h: 640 } },
        ["hero.webp", "portion.webp", "base.webp"],
        "not both",
      ],
      [
        { ...tofuKit, pile: { w: 360, h: 360 } },
        ["hero.webp", "pile.webp"],
        "kit.pile is not allowed",
      ],
    ];
    for (const [kit, images, message] of bad) {
      try {
        writeKit(root, "tofu", kit, images);
        const r = build(root);
        expect(r.status).not.toBe(0);
        expect(r.stderr).toContain(message);
      } finally {
        rmSync(join(root, "src/art/kits"), { recursive: true, force: true });
      }
    }
  });

  it("a kit whose id differs from its folder fails the build", () => {
    try {
      writeKit(root, "tofu", { ...tofuKit, id: "tempeh" });
      expect(build(root).status).not.toBe(0);
    } finally {
      rmSync(join(root, "src/art/kits"), { recursive: true, force: true });
    }
  });
});

describe("C6 kit sidecar schema", () => {
  it("requires id, placeholder, hero, dominant and credit and forbids src paths", () => {
    expect(schema.required.sort()).toEqual(["credit", "dominant", "hero", "id", "placeholder"]);
    expect(schema.additionalProperties).toBe(false);
    expect(schema.$defs.img.required.sort()).toEqual(["h", "w"]);
    expect(schema.$defs.img.additionalProperties).toBe(false);
  });

  it("a kit is a hero plus one portion or one base: no pile, pieces or atlas", () => {
    expect(Object.keys(schema.properties).sort()).toEqual(
      ["base", "credit", "dominant", "generation", "hero", "id", "placeholder", "portion"].sort(),
    );
  });

  it("the generation record holds model, quantization, steps, size, seed, full prompt and date", () => {
    expect(schema.properties.generation.required).toEqual(
      expect.arrayContaining([
        "model",
        "quantize",
        "steps",
        "width",
        "height",
        "seed",
        "prompt",
        "date",
        "source",
        "pipeline",
      ]),
    );
    expect(schema.properties.generation.additionalProperties).toBe(false);
  });
});

describe("C6 camera", () => {
  // Worst case: Extra (1.15) with the jitter at its +4% edge.
  const WORST = 1.15 * 1.04;
  const COUNTS = [1, 2, 3, 4, 5, 6];
  const MOUND = { w: 4, h: 3 };

  it("the bowl: the inner rim's ellipse, the image standing on its foot line and the table shadow", () => {
    expect(CAMERA).toEqual({ tilt: 0.54, jitterDeg: 2, maxAspect: 0.95 });
    expect(BOWL).toEqual({
      size: 1000,
      cx: 500,
      rim: { cy: 420, rx: 400, ry: 215 },
      image: { x: 75, w: 850, foot: 900 },
      shadow: { cx: 525, cy: 868, rx: 293, ry: 52 },
    });
  });

  it("the ring: portion widths and radii for 1 to 6 toppings around its center", () => {
    expect(RING).toEqual({
      cx: 500,
      cy: 470,
      size: [400, 396, 360, 330, 295, 280],
      radius: [0, 164, 190, 203, 213, 230],
    });
  });

  it("every contact shadow stays inside the inner rim at Extra with maximum jitter", () => {
    for (const n of COUNTS) {
      for (const s of placement.spotLayout(n)) {
        const e = restShadow(s.size * WORST);
        for (let deg = 0; deg < 360; deg += 5) {
          const t = (deg * Math.PI) / 180;
          const dx = s.x + e.cx + e.rx * Math.cos(t) - BOWL.cx;
          const dy = s.y + e.cy + e.ry * Math.sin(t) - BOWL.rim.cy;
          expect((dx / BOWL.rim.rx) ** 2 + (dy / BOWL.rim.ry) ** 2).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("every portion stays at least 65% visible at Regular and 40% at Extra", () => {
    const visible = (n: number, scale: number): number => {
      const spots = placement.spotLayout(n);
      const drawn = placement.drawOrder(spots).map((i) => {
        const s = spots[i] as Spot;
        const b = portionBox(MOUND, s.size * scale);
        return { x: s.x, y: s.y - b.h / 2, rx: b.w / 2, ry: b.h / 2 };
      });
      const shares = drawn.map((p, k) => {
        let all = 0;
        let seen = 0;
        for (let u = -1; u <= 1; u += 0.025) {
          for (let v = -1; v <= 1; v += 0.025) {
            if (u * u + v * v > 1) continue;
            all += 1;
            const [x, y] = [p.x + u * p.rx, p.y + v * p.ry];
            const hidden = drawn
              .slice(k + 1)
              .some((f) => ((x - f.x) / f.rx) ** 2 + ((y - f.y) / f.ry) ** 2 < 1);
            if (!hidden) seen += 1;
          }
        }
        return seen / all;
      });
      return Math.min(...shares);
    };
    for (const n of COUNTS) {
      expect(visible(n, 1)).toBeGreaterThanOrEqual(0.65);
      expect(visible(n, 1.15)).toBeGreaterThanOrEqual(0.4);
    }
  });

  it("SHARED_ART_IDS are bowl, cup and bottle", () => {
    expect(SHARED_ART_IDS).toEqual(["bowl", "cup", "bottle"]);
  });
});

describe("C6 getArt", () => {
  it("returns the generated manifest entry with its placeholder flag", () => {
    for (const id of Object.keys(manifest)) {
      expect(placement.getArt(id)).toEqual(manifest[id]);
    }
    for (const id of SHARED_ART_IDS) expect(placement.getArt(id).id).toBe(id);
  });

  it("falls back to a placeholder entry for an unknown id instead of throwing", () => {
    const art = placement.getArt("no-such-item");
    expect(art.id).toBe("no-such-item");
    expect(art.placeholder).toBe(true);
    expect(art.hero.src).not.toBe("");
  });
});

describe("C6 placement", () => {
  const TAU = 2 * Math.PI;

  contractIt(
    placement,
    "spotLayout: one spot per topping on the ring, clockwise from 60 degrees above three o'clock",
    () => {
      expect(placement.spotLayout(0)).toEqual([]);
      expect(placement.spotLayout(7)).toHaveLength(6);
      for (let n = 1; n <= 6; n++) {
        const spots: Spot[] = placement.spotLayout(n);
        expect(spots).toHaveLength(n);
        const r = RING.radius[n - 1] ?? 0;
        spots.forEach((s, i) => {
          // The title keeps its old words for the contract guard: since T62 the start angle is
          // 180 / n clockwise from the back, on a ring foreshortened by the camera.
          const deg = 180 / n + (i * 360) / n;
          const theta = (deg * TAU) / 360;
          expect(s.index).toBe(i);
          expect(s.x).toBeCloseTo(500 + r * Math.sin(theta), 1);
          expect(s.y).toBeCloseTo(470 - 0.54 * r * Math.cos(theta), 1);
          // Portions stand upright.
          expect(s.rot).toBe(0);
          expect(s.size).toBe(RING.size[n - 1]);
        });
      }
      // The first spot sits at the back right.
      const [first] = placement.spotLayout(3);
      expect(first?.x).toBeGreaterThan(500);
      expect(first?.y).toBeLessThan(470);
    },
  );

  contractIt(
    placement,
    "floorLayout: one base fills the floor, two bases split it left and right",
    () => {
      expect(placement.floorLayout(1)).toEqual([{ half: "full" }]);
      expect(placement.floorLayout(2)).toEqual([{ half: "left" }, { half: "right" }]);
    },
  );

  contractIt(placement, "pileScale: light 0.7, regular 1, extra 1.15", () => {
    expect(placement.pileScale("light")).toBe(0.7);
    expect(placement.pileScale("regular")).toBe(1);
    expect(placement.pileScale("extra")).toBe(1.15);
  });

  contractIt(
    placement,
    "placePortion: the spot's position, seeded rotation and scale jitter only",
    () => {
      for (let n = 1; n <= 6; n++) {
        for (const spot of placement.spotLayout(n)) {
          const args = { itemId: "chicken-breast", spot };
          const p = placement.placePortion(args);
          expect(placement.placePortion(args)).toEqual(p);
          expect(p.index).toBe(spot.index);
          expect(p.x).toBe(spot.x);
          expect(p.y).toBe(spot.y);
          expect(Math.abs(p.rot - spot.rot)).toBeLessThanOrEqual(CAMERA.jitterDeg);
          expect(Math.abs(p.size / spot.size - 1)).toBeLessThanOrEqual(0.04 + 1e-9);
        }
      }
      const [spot] = placement.spotLayout(4);
      if (!spot) throw new Error("no spot");
      const a = placement.placePortion({ itemId: "chicken-breast", spot });
      expect(placement.placePortion({ itemId: "tofu", spot })).not.toEqual(a);
      const [, other] = placement.spotLayout(4);
      if (!other) throw new Error("no spot");
      const b = placement.placePortion({ itemId: "chicken-breast", spot: other });
      expect(b.rot - other.rot).not.toBeCloseTo(a.rot - spot.rot, 6);
    },
  );
});
