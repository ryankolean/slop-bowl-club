// Contracts C8, C9 and C12 (docs/factory/contracts.md). Values come from the design spec,
// docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md (Mobile layout (375), Motion vocabulary,
// Allergen tag contrast) and docs/factory/visual-checks.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALLERGENS } from "../../src/contracts/constants.ts";
import type { Diet } from "../../src/contracts/domain.ts";
import type { Fixture } from "../../src/contracts/ui.ts";
import { initialState } from "../../src/state/reducer.ts";
import { DEV_FIXTURE_PREFIX, matchDevRoute } from "../../src/dev/routes.ts";
import * as Share from "../../src/share/index.ts";
import * as ShareSheet from "../../src/components/ShareSheet/index.ts";
import * as T from "../../src/styles/tokens.ts";

// Read from disk: Vitest blanks CSS imports, `?raw` included.
const tokensCss = readFileSync(new URL("../../src/styles/tokens.css", import.meta.url), "utf8");

const fixtureModules = import.meta.glob<{ default: Fixture }>("../../src/dev/fixtures/*.ts", {
  eager: true,
});
const wireframes = Object.keys(import.meta.glob("../../docs/wireframes/png/*.png")).map((p) =>
  (p.split("/").pop() ?? "").replace(/\.png$/, ""),
);
const fixtures = Object.entries(fixtureModules).map(([path, mod]) => ({
  file: (path.split("/").pop() ?? "").replace(/\.ts$/, ""),
  fixture: mod.default,
}));

describe("C9 fixtures", () => {
  it("has a fixture for every Wave 1 screen", () => {
    const ids = fixtures.map((f) => f.fixture.id);
    expect(ids).toEqual(expect.arrayContaining(["w02", "primitives"]));
  });

  it("names every fixture file after its id, and ids are unique", () => {
    for (const { file, fixture } of fixtures) expect(fixture.id).toBe(file);
    const ids = fixtures.map((f) => f.fixture.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses ids the fixture route accepts", () => {
    for (const { fixture } of fixtures) {
      expect(matchDevRoute(`${DEV_FIXTURE_PREFIX}${fixture.id}`)).toEqual({
        kind: "fixture",
        id: fixture.id,
      });
    }
  });

  it("gives every fixture an app route and a full bowl state", () => {
    for (const { fixture } of fixtures) {
      expect(fixture.route.startsWith("/")).toBe(true);
      expect(Object.keys(fixture.state).sort()).toEqual(Object.keys(initialState).sort());
    }
  });

  it("points wireframes at real PNGs and viewports at real sizes", () => {
    for (const { fixture } of fixtures) {
      if (fixture.wireframe !== undefined) expect(wireframes).toContain(fixture.wireframe);
      if (fixture.viewport !== undefined) {
        expect(fixture.viewport.w).toBeGreaterThanOrEqual(320);
        expect(fixture.viewport.h).toBeGreaterThanOrEqual(568);
      }
      expect(["app", "primitives", undefined]).toContain(fixture.harness);
    }
  });

  it("renders w02 through the app at 375 wide on the build route", () => {
    const w02 = fixtures.find((f) => f.fixture.id === "w02")?.fixture;
    expect(w02).toMatchObject({ route: "/build", viewport: { w: 375, h: 812 }, wireframe: "w02" });
    expect(w02?.harness ?? "app").toBe("app");
    expect(w02?.state.step).toBe("base");
  });

  it("renders the primitives fixture through the gallery harness", () => {
    const p = fixtures.find((f) => f.fixture.id === "primitives")?.fixture;
    expect(p?.harness).toBe("primitives");
  });
});

describe("C9 fixture route matching", () => {
  it("matches /dev/fixture/:id with an optional variant", () => {
    expect(matchDevRoute("/dev/fixture/w02")).toEqual({ kind: "fixture", id: "w02" });
    expect(matchDevRoute("/dev/fixture/w05-limit")).toEqual({ kind: "fixture", id: "w05-limit" });
    expect(matchDevRoute("/dev/fixture/w02/")).toEqual({ kind: "fixture", id: "w02" });
  });

  it("rejects other paths and odd ids", () => {
    for (const path of [
      "/",
      "/build",
      "/dev/fixture/",
      "/dev/fixture",
      "/dev/fixture/../etc",
      "/dev/fixture/w02/extra",
      "/dev/fixture/%2e%2e",
      "/dev/fixture/<script>",
      "/dev/fixture/W02",
      "/xdev/fixture/w02",
    ]) {
      expect(matchDevRoute(path), path).toBeNull();
    }
  });
});

// Parses `--name: value;` declarations from the :root block of tokens.css.
function cssDeclarations(css: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    const [, name, value] = m;
    if (name !== undefined && value !== undefined) out.set(name, value.trim().replace(/\s+/g, " "));
  }
  return out;
}

// WCAG 2.x contrast ratio between two #rrggbb colors.
function contrast(a: string, b: string): number {
  const lum = (hex: string): number => {
    const n = Number.parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    const [r = 0, g = 0, bl = 0] = ch;
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const DIETS: readonly Diet[] = ["vegan", "vegetarian", "omni"];

// C8 names, frozen in Wave 1. Values may change in a brand pass; names may not.
const FROZEN_NAMES = [
  "--c-surface",
  "--c-card",
  "--c-ink",
  "--c-ink-2",
  "--c-accent",
  "--c-accent-ink",
  "--c-focus",
  "--c-danger",
  ...ALLERGENS.map((a) => `--c-allergen-${a}`),
  ...DIETS.map((d) => `--c-diet-${d}`),
  "--s-1",
  "--s-2",
  "--s-3",
  "--s-4",
  "--s-5",
  "--s-6",
  "--gutter",
  "--z-header",
  "--z-meter",
  "--z-tabs",
  "--z-steprow",
  "--z-actionbar",
  "--tap-min",
  "--tag-min",
  "--f-display",
  "--f-body",
  "--f-mono",
  "--t-1",
  "--t-2",
  "--t-3",
  "--t-4",
  "--t-5",
  "--t-6",
  "--r-card",
  "--r-pill",
  "--shadow-table",
  "--zi-sheet",
  "--zi-popover",
  "--zi-toast",
  "--zi-scrim",
];

describe("C8 design tokens", () => {
  const declared = cssDeclarations(tokensCss);
  const derived = T.cssVars();

  it("declares every frozen token name in tokens.css", () => {
    for (const name of FROZEN_NAMES) expect(declared.has(name), name).toBe(true);
  });

  it("keeps tokens.css and tokens.ts in sync, value for value", () => {
    expect(Object.fromEntries(declared)).toEqual(derived);
  });

  it("uses the spec spacing scale, gutter and zone heights", () => {
    expect(T.SPACE).toEqual([4, 8, 12, 16, 24, 32]);
    expect(T.GUTTER).toBe(16);
    expect(T.ZONE).toMatchObject({
      header: 44,
      meter: 40,
      tabs: 40,
      steprow: 40,
      actionbar: 60,
      bowl: {
        open: 0.4,
        picked: 0.28,
        scrolled: 112,
        short: { open: 0.36, picked: 0.24, scrolled: 96 },
        caps: { open: 360, picked: 260 },
      },
    });
  });

  it("uses the spec breakpoints, content width and targets", () => {
    expect(T.BP).toEqual({
      xs: 360,
      phoneL: 430,
      tablet: 600,
      desktop: 1024,
      wide: 1280,
      xl: 1600,
      shortH: 700,
    });
    expect(T.CONTENT_MAX).toBe(1440);
    expect(T.TARGET).toEqual({ tapMin: 44, tagMin: 24, cardPortionGap: 8 });
  });

  it("uses the spec motion timings", () => {
    expect(T.MOTION).toEqual({
      press: { ms: 80, scale: 0.96 },
      swapOut: 100,
      stagger: { ms: 30, max: 8 },
      flip: 250,
      toast: { in: 200, hold: { short: 2000, long: 5000 } },
      reducedFade: 150,
      replayMax: 4000,
      signatureMax: 600,
      liveDebounce: 400,
      undo: 5000,
      wiggleAt: 4000,
    });
  });

  it("stacks the scrim under sheets, popovers and toasts", () => {
    expect(T.Z.scrim).toBeLessThan(T.Z.sheet);
    expect(T.Z.sheet).toBeLessThan(T.Z.popover);
    expect(T.Z.popover).toBeLessThan(T.Z.toast);
  });

  it("meets 4.5:1 text contrast for the core color pairs", () => {
    const c = T.COLOR;
    expect(contrast(c.ink, c.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.ink, c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.ink2, c.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.ink2, c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accentInk, c.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.danger, c.card)).toBeGreaterThanOrEqual(4.5);
  });

  it("gives allergen and diet marks at least 3:1 against the card", () => {
    for (const a of ALLERGENS)
      expect(contrast(T.COLOR.allergen[a], T.COLOR.card), a).toBeGreaterThanOrEqual(3);
    for (const d of DIETS)
      expect(contrast(T.COLOR.diet[d], T.COLOR.card), d).toBeGreaterThanOrEqual(3);
  });

  it("measures contrast like WCAG", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});

describe("C9 share entry points (stubs for T36)", () => {
  it("exports schedulePreviewUpload and getTurnstileToken", () => {
    expect(typeof Share.schedulePreviewUpload).toBe("function");
    expect(typeof Share.getTurnstileToken).toBe("function");
  });

  it("exports the ShareSheet component", () => {
    expect(typeof ShareSheet.ShareSheet).toBe("function");
  });
});
