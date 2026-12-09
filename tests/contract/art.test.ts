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
import type { Form, Portion } from "../../src/contracts/domain.ts";
import * as placement from "../../src/art/placement.ts";
import { manifest } from "../../src/art/manifest.ts";
import { contractIt } from "./helpers.ts";
import { BOWL, PIECE_BASE, SHARED_ART_IDS } from "../../src/art/types.ts";
import type { Manifest, Wedge } from "../../src/art/types.ts";
import schema from "../../src/art/kit.schema.json";

const repo = join(import.meta.dirname, "../..");
const script = join(repo, "scripts/art/build-manifest.mjs");
const GENERATED = new Set(["manifest.ts", "credits.json", "version.ts"]);
const FORMS: Form[] = ["grain", "chunk", "slice", "shred", "round", "floret"];
const PORTIONS: Portion[] = ["light", "regular", "extra"];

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
    const shared: readonly string[] = SHARED_ART_IDS;
    const ingredients = readdirSync(placeholders)
      .filter((f) => f.endsWith(".webp"))
      .map((f) => f.slice(0, -".webp".length))
      .filter((id) => !shared.includes(id));
    const components = readdirSync(join(placeholders, "sauces"))
      .filter((f) => f.endsWith(".svg"))
      .map((f) => f.slice(0, -".svg".length));

    expect(ingredients).toHaveLength(39);
    expect(components).toHaveLength(39);
    const expected = [...ingredients, ...components, ...SHARED_ART_IDS].sort();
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
      expect(entry?.pile).toBeUndefined();
      expect(entry?.pieces).toBeUndefined();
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

  it("a topping kit adds its portion cutout, bridged to `pile` for the renderer until T56", async () => {
    try {
      writeKit(root, "tofu", { ...tofuKit, portion: { w: 384, h: 300 } }, [
        "hero.webp",
        "portion.webp",
      ]);
      expect(build(root).status).toBe(0);
      const tofu = (await loadManifest(root))["tofu"];
      expect(tofu?.portion).toMatchObject({ w: 384, h: 300 });
      expect(tofu?.portion?.src).toContain("kits/tofu/portion.webp");
      expect(tofu?.pile).toEqual(tofu?.portion);
      expect(tofu?.base).toBeUndefined();
      expect(tofu?.pieces).toBeUndefined();
    } finally {
      rmSync(join(root, "src/art/kits"), { recursive: true, force: true });
    }
  });

  it("a base kit adds its base-in-bowl image and no pile", async () => {
    const base = { ...tofuKit, id: "rice-jasmine", base: { w: 640, h: 640 } };
    try {
      writeKit(root, "rice-jasmine", base, ["hero.webp", "base.webp"]);
      expect(build(root).status).toBe(0);
      const rice = (await loadManifest(root))["rice-jasmine"];
      expect(rice?.base?.src).toContain("kits/rice-jasmine/base.webp");
      expect(rice?.portion).toBeUndefined();
      expect(rice?.pile).toBeUndefined();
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

describe("C6 geometry constants", () => {
  it("bowl coordinate system: viewBox 1000, center 500, rim 470, floor 400, wedges 150 to 400", () => {
    expect(BOWL).toEqual({ size: 1000, cx: 500, cy: 500, rim: 470, floor: 400, r0: 150, r1: 400 });
  });

  it("PIECE_BASE is 90 viewBox units", () => {
    expect(PIECE_BASE).toBe(90);
  });

  it("SHARED_ART_IDS are bowl, linen, cup and bottle", () => {
    expect(SHARED_ART_IDS).toEqual(["bowl", "linen", "cup", "bottle"]);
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
  const close = (a: number, b: number) => {
    expect(a).toBeCloseTo(b, 9);
  };

  contractIt(
    placement,
    "wedgeLayout: equal angles clockwise from 12 o'clock between radius 150 and 400",
    () => {
      expect(placement.wedgeLayout(0)).toEqual([]);
      for (let n = 1; n <= 6; n++) {
        const wedges: Wedge[] = placement.wedgeLayout(n);
        expect(wedges).toHaveLength(n);
        wedges.forEach((w, i) => {
          expect(w.index).toBe(i);
          close(w.start, (i * TAU) / n);
          close(w.end, ((i + 1) * TAU) / n);
          expect(w.r0).toBe(150);
          expect(w.r1).toBe(400);
        });
      }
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

  contractIt(
    placement,
    "pieceCount: regular counts per form, x0.5 and x1.5 rounded, clamped to 3..10",
    () => {
      const regular: Record<Form, number> = {
        grain: 5,
        chunk: 8,
        slice: 6,
        shred: 8,
        round: 6,
        floret: 6,
      };
      const expected: Record<Form, Record<Portion, number>> = {
        grain: { light: 3, regular: 5, extra: 8 },
        chunk: { light: 4, regular: 8, extra: 10 },
        slice: { light: 3, regular: 6, extra: 9 },
        shred: { light: 4, regular: 8, extra: 10 },
        round: { light: 3, regular: 6, extra: 9 },
        floret: { light: 3, regular: 6, extra: 9 },
      };
      for (const form of FORMS) {
        expect(placement.pieceCount(form, "regular")).toBe(regular[form]);
        for (const portion of PORTIONS) {
          expect(placement.pieceCount(form, portion)).toBe(expected[form][portion]);
        }
      }
    },
  );

  contractIt(placement, "pileScale: light 0.7, regular 1, extra 1.15", () => {
    expect(placement.pileScale("light")).toBe(0.7);
    expect(placement.pileScale("regular")).toBe(1);
    expect(placement.pileScale("extra")).toBe(1.15);
  });

  contractIt(
    placement,
    "placePieces: seeded by item and area, inside its area, one per pieceCount",
    () => {
      const args = {
        itemId: "chicken-breast",
        areaIndex: 0,
        area: { index: 0, start: 0, end: TAU / 3, r0: 150, r1: 400 },
        form: "chunk",
        portion: "regular",
        frames: 5,
      } as const;
      const pieces = placement.placePieces(args);
      expect(pieces).toHaveLength(placement.pieceCount("chunk", "regular"));
      expect(placement.placePieces(args)).toEqual(pieces);
      expect(placement.placePieces({ ...args, areaIndex: 1 })).not.toEqual(pieces);
      expect(placement.placePieces({ ...args, itemId: "tofu" })).not.toEqual(pieces);
      for (const p of pieces) {
        expect(Number.isInteger(p.frame)).toBe(true);
        expect(p.frame).toBeGreaterThanOrEqual(0);
        expect(p.frame).toBeLessThan(5);
        expect(p.scale).toBeGreaterThan(0);
        const r = Math.hypot(p.x - 500, p.y - 500);
        expect(r).toBeLessThanOrEqual(400);
        // Inside the wedge's angle, measured clockwise from 12 o'clock.
        const theta = (Math.atan2(p.x - 500, 500 - p.y) + TAU) % TAU;
        expect(theta).toBeLessThanOrEqual(TAU / 3);
      }
      const floor = placement.placePieces({ ...args, area: "floor-left", form: "grain" });
      expect(floor).toHaveLength(placement.pieceCount("grain", "regular"));
      for (const p of floor) {
        expect(p.x).toBeLessThanOrEqual(500);
        expect(Math.hypot(p.x - 500, p.y - 500)).toBeLessThanOrEqual(400);
      }
    },
  );
});
