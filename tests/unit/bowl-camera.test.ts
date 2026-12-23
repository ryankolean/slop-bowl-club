// T62: the bowl seen from slightly above. Spots are resting points on a tilted ring, and these are the
// limits the ring's sizes and radii may be tuned inside (design, The bowl > Spots).
import { describe, expect, it } from "vitest";
import {
  baseUnder,
  foodClipPath,
  frontStrip,
  hitBox,
  portionBox,
  projectY,
  restShadow,
  SURFACE_BOX,
  type Box,
} from "../../src/art/geometry.ts";
import { drawOrder, spotLayout } from "../../src/art/placement.ts";
import { BOWL, CAMERA, RING, type Spot } from "../../src/art/types.ts";

const COUNTS = [1, 2, 3, 4, 5, 6] as const;
/** Extra with the size jitter at its upper edge. */
const WORST = 1.15 * 1.04;
const MOUND = { w: 400, h: 300 };

/** Points on the ellipse fitted to a box, on a grid, in the bowl's coordinates. */
function samples(s: Spot, box: Box, steps = 80): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      const u = (2 * i) / steps - 1;
      const v = (2 * j) / steps - 1;
      if (u * u + v * v > 1) continue;
      out.push({
        x: s.x + box.x + ((u + 1) / 2) * box.w,
        y: s.y + box.y + ((v + 1) / 2) * box.h,
      });
    }
  }
  return out;
}

function covers(s: Spot, box: Box, p: { x: number; y: number }): boolean {
  const u = (p.x - (s.x + box.x + box.w / 2)) / (box.w / 2);
  const v = (p.y - (s.y + box.y + box.h / 2)) / (box.h / 2);
  return u * u + v * v < 1;
}

const inRim = (x: number, y: number) =>
  ((x - BOWL.cx) / BOWL.rim.rx) ** 2 + ((y - BOWL.rim.cy) / BOWL.rim.ry) ** 2;

/**
 * The widest-footed real portions (seitan, paneer, salmon, sausage) are blocks, not mounds: their lower
 * outline, in shares of the portion's width from its resting point.
 */
const BLOCK = [-1, 1].flatMap((side) =>
  [
    [0.49, -0.3],
    [0.485, -0.05],
    [0.47, -0.034],
    [0.44, -0.018],
    [0, 0],
  ].map(([x = 0, y = 0]) => ({ x: side * x, y })),
);

/** How far `points` (from the resting point) reach toward the front lip, 1 at the lip, turned `deg`. */
function lipReach(s: Spot, points: { x: number; y: number }[], deg: number): number {
  const t = (deg * Math.PI) / 180;
  return Math.max(
    ...points.map((p) => {
      const x = s.x + p.x * Math.cos(t) - p.y * Math.sin(t);
      const y = s.y + p.x * Math.sin(t) + p.y * Math.cos(t);
      // Above the rim's widest line the clip is open.
      return y <= BOWL.rim.cy ? 0 : inRim(x, y);
    }),
  );
}

/** The least visible portion's share for `n` portions at `scale`, front ones covering back ones. */
function leastVisible(n: number, scale: number): number {
  const spots = spotLayout(n);
  const order = drawOrder(spots).map((i) => spots[i] as Spot);
  const shares = order.map((s, k) => {
    const box = portionBox(MOUND, s.size * scale);
    const pts = samples(s, box);
    const seen = pts.filter((p) =>
      order.slice(k + 1).every((f) => !covers(f, portionBox(MOUND, f.size * scale), p)),
    );
    return seen.length / pts.length;
  });
  return Math.min(...shares);
}

describe("camera", () => {
  it("spots rest on the tilted ring", () => {
    for (const n of COUNTS) {
      const r = RING.radius[n - 1] ?? 0;
      spotLayout(n).forEach((s, i) => {
        const t = ((180 / n + (i * 360) / n) * Math.PI) / 180;
        expect(s.x).toBeCloseTo(500 + r * Math.sin(t), 1);
        expect(s.y).toBeCloseTo(RING.cy - 0.54 * r * Math.cos(t), 1);
        expect(s.rot).toBe(0);
        expect(s.size).toBe(RING.size[n - 1]);
      });
    }
  });

  it("an odd count puts one portion front and center", () => {
    for (const n of [3, 5]) {
      const spots = spotLayout(n);
      const front = Math.max(...spots.map((s) => s.y));
      expect(spots.filter((s) => s.y === front).map((s) => s.x)).toEqual([500]);
    }
  });

  it("draws back to front, ties in pick order", () => {
    expect(drawOrder([])).toEqual([]);
    expect(drawOrder(spotLayout(2))).toEqual([0, 1]);
    expect(drawOrder(spotLayout(4))).toEqual([0, 3, 1, 2]);
    expect(drawOrder(spotLayout(6))).toEqual([0, 5, 1, 4, 2, 3]);
  });

  it("projects onto the surface around the ring's center", () => {
    expect(projectY(RING.cy)).toBe(RING.cy);
    expect(projectY(RING.cy + 100)).toBeCloseTo(RING.cy + 54, 6);
  });
});

describe("the food's surface", () => {
  it("has the 640 by 344 shape base art ships in, below the back lip and behind the front one", () => {
    expect(SURFACE_BOX.h / SURFACE_BOX.w).toBeCloseTo(344 / 640, 6);
    expect(SURFACE_BOX.y).toBeGreaterThan(BOWL.rim.cy - BOWL.rim.ry);
    expect(SURFACE_BOX.y + SURFACE_BOX.h).toBeGreaterThan(BOWL.rim.cy + BOWL.rim.ry);
  });
});

describe("limits", () => {
  it("every shadow stays inside the rim at Extra with maximum jitter", () => {
    for (const n of COUNTS) {
      for (const s of spotLayout(n)) {
        const e = restShadow(s.size * WORST);
        for (let d = 0; d < 360; d += 3) {
          const t = (d * Math.PI) / 180;
          const at = inRim(s.x + e.cx + e.rx * Math.cos(t), s.y + e.cy + e.ry * Math.sin(t));
          expect(at, `${String(n)} toppings, spot ${String(s.index)}`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("no portion crosses the canvas at Extra with maximum jitter", () => {
    for (const img of [MOUND, { w: 300, h: 600 }]) {
      for (const n of COUNTS) {
        for (const s of spotLayout(n)) {
          const b = portionBox(img, s.size * WORST);
          for (const deg of [-CAMERA.jitterDeg, CAMERA.jitterDeg]) {
            const t = (deg * Math.PI) / 180;
            for (const x of [b.x, b.x + b.w]) {
              for (const y of [b.y, b.y + b.h]) {
                const px = s.x + x * Math.cos(t) - y * Math.sin(t);
                const py = s.y + x * Math.sin(t) + y * Math.cos(t);
                expect(Math.min(px, py)).toBeGreaterThanOrEqual(0);
                expect(Math.max(px, py)).toBeLessThanOrEqual(BOWL.size);
              }
            }
          }
        }
      }
    }
  });

  it("every portion stays visible", () => {
    const seen = COUNTS.map((n) => ({
      n,
      regular: leastVisible(n, 1),
      extra: leastVisible(n, 1.15),
    }));
    console.info(
      `least visible portion: ${seen.map((v) => `${String(v.n)}: ${v.regular.toFixed(2)} regular, ${v.extra.toFixed(2)} extra`).join("; ")}`,
    );
    for (const v of seen) {
      expect(v.regular, `${String(v.n)} at Regular`).toBeGreaterThanOrEqual(0.65);
      expect(v.extra, `${String(v.n)} at Extra`).toBeGreaterThanOrEqual(0.4);
    }
  });

  it("the front lip hides no portion", () => {
    // The region: open above the rim's widest line, the inner rim's ellipse below it.
    expect(foodClipPath()).toBe("M0 0H1000V420H900A400 215 0 0 1 100 420H0Z");
    // Maximum jitter is the size and the tilt. Mounds as tall as our art's, and its square blocks.
    const mound = (h: number) => (s: Spot) =>
      samples({ ...s, x: 0, y: 0 }, portionBox({ w: 400, h }, s.size * WORST));
    const shapes: [string, (s: Spot) => { x: number; y: number }[]][] = [
      ["mound 0.75", mound(300)],
      ["mound 0.45", mound(180)],
      ["mound 0.4", mound(160)],
      ["block", (s) => BLOCK.map((p) => ({ x: p.x * s.size * WORST, y: p.y * s.size * WORST }))],
    ];
    for (const [name, points] of shapes) {
      for (const deg of [-CAMERA.jitterDeg, 0, CAMERA.jitterDeg]) {
        for (const n of COUNTS) {
          const worst = Math.max(...spotLayout(n).map((s) => lipReach(s, points(s), deg)));
          expect
            .soft(worst, `${String(n)} toppings, ${name}, ${String(deg)} degrees`)
            .toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe("a portion on its spot", () => {
  it("a topping on the seam uses one base", () => {
    const at = (x: number): Spot => ({ index: 0, x, y: 500, rot: 0, size: 300 });
    expect(baseUnder(at(499), 2)).toBe("left");
    expect(baseUnder(at(500), 2)).toBe("right");
    expect(baseUnder(at(700), 2)).toBe("right");
    expect(baseUnder(at(300), 1)).toBe("full");
  });

  it("a portion scales around its resting point", () => {
    for (const s of [0.7, 1, 1.15]) {
      const b = portionBox(MOUND, 300 * s);
      expect(b.y + b.h).toBe(0);
      expect(b.x + b.w / 2).toBeCloseTo(0, 9);
      expect(b.w).toBeCloseTo(300 * s, 9);
    }
  });

  it("a tall image shrinks whole to the height cap, never distorted", () => {
    const b = portionBox({ w: 300, h: 600 }, 400);
    expect(b.h).toBeCloseTo(400 * CAMERA.maxAspect, 9);
    expect(b.h / b.w).toBeCloseTo(2, 9);
  });

  it("the hit box holds the portion and never shrinks below a finger", () => {
    const big = hitBox(MOUND, 400);
    expect(big).toEqual(portionBox(MOUND, 400));
    const small = hitBox({ w: 400, h: 150 }, 200);
    expect(small.w).toBeGreaterThanOrEqual(242);
    expect(small.h).toBeGreaterThanOrEqual(242);
    expect(small.y + small.h).toBe(0);
  });

  it("the front strip crosses the foot, narrower than the portion and thin", () => {
    const n = (frontStrip(100).match(/-?[\d.]+/g) ?? []).map(Number);
    const xs = n.filter((_, i) => i % 2 === 0);
    const ys = n.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-50);
    expect(Math.max(...xs)).toBeLessThanOrEqual(50);
    expect(Math.min(...ys)).toBeLessThan(0);
    expect(Math.max(...ys)).toBeGreaterThan(0);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(15);
  });
});
