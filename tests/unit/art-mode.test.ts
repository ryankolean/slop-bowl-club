/// <reference types="node" />
// T18a (SUMMIT-524): fixtures honor `flags.art` (contract C9). Screen and export baselines force
// `art: "placeholder"`, so a kit landing for an id must leave them unchanged, while a kit fixture
// (`art: "kits"`) and production (no fixture route) show the kit.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Manifest, ManifestEntry } from "../../src/art/types.ts";
import { IngredientCard } from "../../src/components/IngredientCard";
import { SauceChip } from "../../src/components/SauceChip/SauceChip.tsx";
import type { Ingredient } from "../../src/contracts/domain.ts";
import { ingredientById } from "../../src/data";
import { FixtureRoute } from "../../src/dev/FixtureRoute.tsx";
import { findArt, getArt, getArtMode, setArtMode } from "../../src/art/placement.ts";

const repo = join(import.meta.dirname, "../..");
const script = join(repo, "scripts/art/build-manifest.mjs");
const GENERATED = ["manifest.ts", "credits.json", "version.ts"];

// The temporary kits: rice-jasmine (a base on w02's grid) and s-soy (a sauce component).
const KIT_IDS = ["rice-jasmine", "s-soy"] as const;
const kitEntry = (id: string): ManifestEntry => ({
  id,
  hero: { src: `/kits/${id}/hero.webp`, w: 640, h: 640 },
  dominant: "#e9dcc0",
  credit: { kind: "generated", source: "test", license: "MIT", prompt: "top-down" },
  placeholder: false,
});

// The real (pre-kit) manifest, captured by the mock below. vi.mock is hoisted above kitEntry, so
// the mock builds its kit entries inline.
const real = vi.hoisted((): { manifest: Manifest } => ({ manifest: {} }));
vi.mock("../../src/art/manifest.ts", async (load) => {
  const mod = await load<{ manifest: Manifest; placeholders: Manifest }>();
  real.manifest = mod.manifest;
  const manifest: Record<string, ManifestEntry> = { ...mod.manifest };
  const placeholders: Record<string, ManifestEntry> = { ...mod.placeholders };
  // "new-item" is a kit for an id that had no entry before it landed.
  const kits = ["rice-jasmine", "s-soy", "new-item"];
  for (const id of kits) {
    const entry = mod.manifest[id];
    if (entry) placeholders[id] = entry;
    manifest[id] = {
      id,
      hero: { src: `/kits/${id}/hero.webp`, w: 640, h: 640 },
      dominant: "#e9dcc0",
      credit: { kind: "generated", source: "test", license: "MIT", prompt: "top-down" },
      placeholder: false,
    };
  }
  return { manifest, placeholders, kitIds: new Set(kits) };
});

let root: Root | null = null;
const roots: string[] = [];
afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  document.body.innerHTML = "";
  delete document.documentElement.dataset["reducedMotion"];
  setArtMode("kits");
  for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function mount(el: Parameters<Root["render"]>[0]): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root?.render(el);
  });
  return host;
}

function heroSrc(host: HTMLElement, selector: string): string | null {
  return host.querySelector(selector)?.querySelector("img")?.getAttribute("src") ?? null;
}

function ingredient(id: string): Ingredient {
  const i = ingredientById(id);
  if (!i) throw new Error(`no ${id}`);
  return i;
}

describe("getArt honors the art mode", () => {
  it("defaults to kits, so production (no fixture route) shows a kit where one exists", () => {
    expect(getArtMode()).toBe("kits");
    for (const id of KIT_IDS) expect(getArt(id)).toEqual(kitEntry(id));
  });

  it("placeholder mode returns the exact pre-kit entry, so its baselines cannot change", () => {
    setArtMode("placeholder");
    for (const id of KIT_IDS) expect(getArt(id)).toEqual(real.manifest[id]);
    expect(getArt("tofu")).toEqual(real.manifest["tofu"]);
  });

  it("ids without a kit read the same in both modes", () => {
    const kits = getArt("tofu");
    setArtMode("placeholder");
    expect(getArt("tofu")).toBe(kits);
  });

  it("findArt is the same lookup without the unknown-id fallback", () => {
    expect(findArt("no-such-item")).toBeUndefined();
    expect(getArt("no-such-item").placeholder).toBe(true);
    setArtMode("placeholder");
    expect(findArt("rice-jasmine")).toEqual(real.manifest["rice-jasmine"]);
  });

  it("a kit for a new id is absent in placeholder mode, as it was before the kit", () => {
    expect(findArt("new-item")).toEqual(kitEntry("new-item"));
    setArtMode("placeholder");
    expect(findArt("new-item")).toBeUndefined();
    expect(getArt("new-item")).toEqual({ ...getArt("no-such-item"), id: "new-item" });
  });
});

describe("cards and chips read art through the mode", () => {
  it("an ingredient card shows the kit in kits mode and the placeholder in placeholder mode", () => {
    const card = () =>
      createElement(IngredientCard, {
        ingredient: ingredient("rice-jasmine"),
        pick: null,
        grams: 160,
        filtered: false,
        rejection: null,
        onToggle: vi.fn(),
        onPortion: vi.fn(),
      });
    let host = mount(card());
    expect(heroSrc(host, '[data-testid="card-rice-jasmine"]')).toBe("/kits/rice-jasmine/hero.webp");
    act(() => {
      root?.unmount();
    });

    setArtMode("placeholder");
    host = mount(card());
    expect(heroSrc(host, '[data-testid="card-rice-jasmine"]')).toBe(
      real.manifest["rice-jasmine"]?.hero.src,
    );
  });

  it("a sauce chip shows the kit in kits mode and the placeholder in placeholder mode", () => {
    const chip = () =>
      createElement(SauceChip, {
        label: "Soy",
        pressed: false,
        onPress: vi.fn(),
        testId: "chip-s-soy",
        componentId: "s-soy",
      });
    let host = mount(chip());
    expect(host.querySelector("img")?.getAttribute("src")).toBe("/kits/s-soy/hero.webp");
    act(() => {
      root?.unmount();
    });

    setArtMode("placeholder");
    host = mount(chip());
    expect(host.querySelector("img")?.getAttribute("src")).toBe(real.manifest["s-soy"]?.hero.src);
  });
});

describe("the fixture route sets the mode from flags.art", () => {
  async function untilReady(host: HTMLElement): Promise<void> {
    const flag = () =>
      host.querySelector('[data-testid="fixture-root"]')?.getAttribute("data-fixture-ready");
    for (let i = 0; i < 200 && flag() !== "true"; i++) {
      await act(() => new Promise((r) => setTimeout(r, 10)));
    }
  }

  it("w02 (art: placeholder) renders the placeholder card for an id that has a kit", async () => {
    const host = mount(createElement(FixtureRoute, { id: "w02" }));
    await untilReady(host);
    expect(getArtMode()).toBe("placeholder");
    expect(heroSrc(host, '[data-testid="card-rice-jasmine"]')).toBe(
      real.manifest["rice-jasmine"]?.hero.src,
    );
  });

  it("leaving the fixture route restores kits", async () => {
    const host = mount(createElement(FixtureRoute, { id: "w02" }));
    await untilReady(host);
    act(() => {
      root?.unmount();
    });
    root = null;
    // The reset waits a microtask, so a StrictMode remount never sees it.
    await Promise.resolve();
    expect(getArtMode()).toBe("kits");
  });

  it("keeps the fixture's mode through a StrictMode remount", async () => {
    const host = mount(createElement(StrictMode, null, createElement(FixtureRoute, { id: "w02" })));
    await untilReady(host);
    await Promise.resolve();
    expect(getArtMode()).toBe("placeholder");
  });
});

describe("art:manifest emits the placeholder entry for ids that have a kit", () => {
  function artTree(): string {
    const dir = mkdtempSync(join(tmpdir(), "sbc-art-mode-"));
    roots.push(dir);
    cpSync(join(repo, "src/art"), join(dir, "src/art"), {
      recursive: true,
      filter: (src) => {
        const rel = src.slice(join(repo, "src/art").length + 1);
        return !GENERATED.includes(rel) && rel !== "kits" && !rel.startsWith("kits/");
      },
    });
    return dir;
  }

  function writeKit(dir: string, id: string): void {
    const kit = join(dir, "src/art/kits", id);
    mkdirSync(kit, { recursive: true });
    cpSync(join(dir, "src/art/placeholders/tofu.webp"), join(kit, "hero.webp"));
    const { hero, ...rest } = kitEntry(id);
    writeFileSync(
      join(kit, "kit.json"),
      JSON.stringify({ ...rest, hero: { w: hero.w, h: hero.h } }),
    );
  }

  // Builds, then reads both exports from the generated source, with each image import resolved to
  // its path (this jsdom project cannot import a module from outside the repo).
  function load(dir: string): { manifest: Manifest; placeholders: Manifest; kitIds: string[] } {
    execFileSync(process.execPath, [script, "--root", dir]);
    const src = readFileSync(join(dir, "src/art/manifest.ts"), "utf8");
    const paths = new Map(
      [...src.matchAll(/^import (img\d+) from "\.\/([^"?]+)\?url&no-inline";$/gm)].map((m) => [
        m[1],
        m[2],
      ]),
    );
    const read = (name: string): Manifest => {
      const literal = new RegExp(
        `export const ${name}: Manifest = (\\{\\}|\\{[\\s\\S]*?\\n\\});`,
      ).exec(src)?.[1];
      if (!literal) throw new Error(`no ${name} export`);
      return JSON.parse(
        literal.replace(/: (img\d+)(,?)$/gm, (_, id: string, comma: string) => {
          return `: ${JSON.stringify(paths.get(id) ?? id)}${comma}`;
        }),
      ) as Manifest;
    };
    const ids = /export const kitIds: ReadonlySet<string> = new Set\((\[.*\])\);/.exec(src)?.[1];
    if (!ids) throw new Error("no kitIds export");
    return {
      manifest: read("manifest"),
      placeholders: read("placeholders"),
      kitIds: JSON.parse(ids) as string[],
    };
  }

  it("emits no placeholder entries when no kit exists", () => {
    const built = load(artTree());
    expect(built.placeholders).toEqual({});
  });

  it("keeps a kit's pre-kit placeholder next to the kit", () => {
    const dir = artTree();
    const before = load(dir);
    writeKit(dir, "rice-jasmine");
    const after = load(dir);
    expect(after.manifest["rice-jasmine"]?.placeholder).toBe(false);
    expect(after.manifest["rice-jasmine"]?.hero.src).toContain("kits/rice-jasmine/hero.webp");
    expect(Object.keys(after.placeholders)).toEqual(["rice-jasmine"]);
    expect(after.placeholders["rice-jasmine"]).toEqual(before.manifest["rice-jasmine"]);
  });

  it("lists every kit id, and a kit for a new id gets no placeholder entry", () => {
    const dir = artTree();
    expect(load(dir).kitIds).toEqual([]);
    writeKit(dir, "new-item");
    writeKit(dir, "rice-jasmine");
    const built = load(dir);
    expect(built.manifest["new-item"]?.placeholder).toBe(false);
    expect(Object.keys(built.placeholders)).toEqual(["rice-jasmine"]);
    expect(built.kitIds).toEqual(["new-item", "rice-jasmine"]);
  });
});
