// T73: the drawn sauce shapes and their tones. The shapes are generated ahead of time, so the browser
// never works out a contour.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { sauceInks } from "../../src/art/sauceInks.ts";
import { paintSauce, sauceSilhouette } from "../../src/art/saucePaint.ts";
import { placeSauces } from "../../src/art/saucePlacement.ts";
import { SAUCE_SHAPES } from "../../src/art/sauceShapes.ts";
import type { SauceLook } from "../../src/lib/sauceLook.ts";

const LOOKS: SauceLook[] = ["zigzag", "mound", "blanket", "glaze", "wet"];
const file = (path: string) => resolve(process.cwd(), path);

const TARGET = {
  key: "t",
  protein: true,
  spot: { index: 0, x: 500, y: 420, size: 400, rot: 0 },
  box: { x: -200, y: -235, w: 400, h: 235 },
};

const draw = (look: SauceLook, color = "#c8321f") => {
  const [place] = placeSauces([look], [TARGET]);
  if (!place) throw new Error(look);
  const pour = { look, place, hit: { x: 0, y: 0, w: 250, h: 250 } };
  return { ...paintSauce(color, pour), plain: sauceSilhouette(pour) };
};

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex: string) => channels(hex).reduce((a, b) => a + b, 0) / 3;

describe("the generated shapes", () => {
  const source = readFileSync(file("src/art/sauceShapes.ts"), "utf8");

  it("match a fresh run of their script", () => {
    const fresh = execFileSync(
      process.execPath,
      [file("scripts/art/sauce-shapes.mjs"), "--stdout"],
      {
        encoding: "utf8",
      },
    );
    expect(fresh === source, "run node scripts/art/sauce-shapes.mjs").toBe(true);
  }, 60_000);

  it("stay under 60 KB, with two decimals at most", () => {
    expect(source.length).toBeLessThan(60 * 1024);
    expect(source).not.toMatch(/\.\d{3}/);
  });

  it("give every look its own silhouette, except the two that share a drape", () => {
    const outlines = LOOKS.map((look) => draw(look).plain.d);
    expect(outlines.every((d) => d.startsWith("M"))).toBe(true);
    expect(new Set(outlines).size).toBe(4);
    expect(outlines[2]).toBe(outlines[3]);
    // The shared drape is told apart by its tones: a clear sauce has a deep core and a lit edge.
    const tones = (look: SauceLook) => sauceInks("#e0a020", look).map((i) => i.outline);
    expect(tones("glaze")).toContain("deep");
    expect(tones("blanket")).not.toContain("deep");
  });

  it("cost at most 22 nodes a sauce, pool and all, so two fit the budget in the fullest bowl", () => {
    for (const look of LOOKS) {
      const { parts } = draw(look);
      const nodes = parts.map((p) => p.paint.length + (p.paint.length > 1 ? 1 : 0));
      // The layer, the tap area and the placed group come on top.
      expect(3 + nodes.reduce((a, b) => a + b, 0), look).toBeLessThanOrEqual(22);
    }
  });

  it("keep the body, the drips, the pool and the highlight apart", () => {
    const parts = (look: SauceLook) => [...new Set(draw(look).parts.map((p) => p.part))].sort();
    expect(parts("zigzag")).toEqual(["body", "highlight", "shade"]);
    expect(parts("mound")).toEqual(["body", "highlight"]);
    const pooled = ["body", "drips", "highlight", "pool"];
    expect(parts("blanket")).toEqual([...pooled, "shade"]);
    expect(parts("glaze")).toEqual([...pooled, "shade"]);
    expect(parts("wet")).toEqual(pooled);
    expect(Object.keys(SAUCE_SHAPES)).toEqual(["zigzag", "mound", "draped", "wet"]);
  });
});

describe("the melted pieces", () => {
  type Pt = [number, number];
  /** A path's outlines as polygons: `M`, relative `c` and `z` are all a melted shape uses. */
  const polygons = (d: string): Pt[][] =>
    d
      .split("M")
      .slice(1)
      .map((loop) => {
        const [start = "", ...curves] = loop.replace("z", "").split("c");
        const nums = (s: string) => (s.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
        let [x = 0, y = 0] = nums(start);
        const out: Pt[] = [[x, y]];
        for (const c of curves) {
          const [a = 0, b = 0, e = 0, f = 0, g = 0, h = 0] = nums(c);
          for (let k = 1; k <= 8; k++) {
            const t = k / 8;
            const [p, q, r] = [3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3];
            out.push([x + p * a + q * e + r * g, y + p * b + q * f + r * h]);
          }
          [x, y] = [x + g, y + h];
        }
        return out;
      });
  /** Where a vertical line crosses the outlines, top to bottom. */
  const crossings = (loops: Pt[][], x: number): number[] =>
    loops
      .flatMap((loop) =>
        loop.flatMap(([ax, ay], i) => {
          const [bx, by] = loop[(i + 1) % loop.length] ?? [ax, ay];
          return ax > x === bx > x ? [] : [ay + ((by - ay) * (x - ax)) / (bx - ax)];
        }),
      )
      .sort((a, b) => a - b);

  it("join without a hairline: the body's own tone runs unbroken across the hem", () => {
    const { body, drips } = SAUCE_SHAPES.draped.pieces;
    const HEM = -100;
    // What the drips piece paints of a tone hides the body piece there, darker tones included.
    const at = (loops: Pt[][], x: number, y: number) =>
      crossings(loops, x).filter((c) => c < y).length % 2 === 1;
    const tops = [body, drips].map(({ tones }) =>
      (["line", "lip", "body", "light"] as const).map((k) => polygons(tones[k])),
    );
    const seen = (x: number, y: number) => {
      let top = "none";
      for (const piece of tops)
        piece.forEach((loops, i) => {
          if (at(loops, x, y)) top = i > 1 ? "body" : "edge";
        });
      return top;
    };
    const breaks: string[] = [];
    for (let x = -150.25; x < 150; x += 2) {
      const column = Array.from({ length: 41 }, (_, i) => seen(x, HEM - 10 + i / 2));
      // A dark run of a few units with the body's tone on both sides is a line across the sauce.
      column.forEach((tone, i) => {
        if (tone !== "edge" || column[i - 1] !== "body") return;
        const next = column.findIndex((c, n) => n > i && c !== "edge");
        if (next > 0 && column[next] === "body")
          breaks.push(`x ${String(x)}: ${String((next - i) / 2)}`);
      });
    }
    expect(breaks).toEqual([]);
  });

  it("join without a seam: a tone starts a pixel above the darker ones it covers, even in a thumbnail", () => {
    const { drips, left, right } = SAUCE_SHAPES.draped.pieces;
    // A 72 px bowl, 1000 units wide. Each edge is softened on its own, so two in one pixel row both show.
    const PIXEL = 1000 / 72;
    /** Where a tone starts in a column: its first outline from the window's edge down. */
    const starts = (d: string, x: number) => crossings(polygons(d), x)[0] ?? NaN;
    // Columns through the middle of each join, where the window cuts and not the sauce's own rim.
    const joins = [
      ["drips", drips.tones, [-68, -5, 34]],
      ["left", left.tones, [-70, -66]],
      ["right", right.tones, [30, 34]],
    ] as const;
    const close: string[] = [];
    for (const [name, tones, columns] of joins) {
      for (const x of columns) {
        const [line, lip, body, deep] = (["line", "lip", "body", "deep"] as const).map((k) =>
          starts(tones[k], x + 0.05),
        ) as [number, number, number, number];
        const gaps = { line: line - body, lip: lip - body, "body under deep": body - deep };
        for (const [tone, gap] of Object.entries(gaps))
          if (!(gap >= PIXEL)) close.push(`${name} x ${String(x)} ${tone}: ${gap.toFixed(1)}`);
      }
    }
    expect(close).toEqual([]);
  });
});

describe("the tones", () => {
  it("are valid colors for any mix, pale, dark or bright", () => {
    for (const look of LOOKS) {
      for (const color of ["#ffffff", "#000000", "#f3ead2", "#4a2410", "#ff2200"]) {
        for (const ink of sauceInks(color, look)) {
          expect(ink.fill, `${look} ${color} ${ink.outline}`).toMatch(/^#[0-9a-f]{6}$/);
        }
      }
    }
  });

  it("carry a pale sauce with a darker line and lip", () => {
    for (const look of ["zigzag", "mound", "blanket"] as const) {
      const pick = (outline: string) =>
        light(sauceInks("#f5efdf", look).findLast((i) => i.outline === outline)?.fill ?? "#ffffff");
      expect(pick("body") - pick("lip"), look).toBeGreaterThan(30);
      expect(pick("lip") - pick("line"), look).toBeGreaterThan(50);
    }
  });

  it("keep the deep core as a thin sauce's darkest tone", () => {
    const inks = sauceInks("#5a2d12", "wet");
    const deep = light(inks.find((i) => i.outline === "deep")?.fill ?? "");
    for (const ink of inks.filter((i) => i.outline !== "deep")) {
      expect(light(ink.fill), ink.outline).toBeGreaterThan(deep);
    }
  });
});
