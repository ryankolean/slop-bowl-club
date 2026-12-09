// T56 placement beyond the C6 contract: every portion stays inside the rim at every topping count
// and portion, toppings run clockwise from the top right, and the jitter never moves a spot.
import { describe, expect, it } from "vitest";
import { pileScale, placePortion, spotLayout } from "../../src/art/placement.ts";
import { BOWL } from "../../src/art/types.ts";

const TAU = 2 * Math.PI;

function angle(p: { x: number; y: number }): number {
  return (Math.atan2(p.x - 500, 500 - p.y) + TAU) % TAU;
}

describe("spots", () => {
  it("keeps every portion inside the rim for 1 to 6 toppings, even at Extra with jitter", () => {
    for (let n = 1; n <= 6; n++) {
      for (const spot of spotLayout(n)) {
        const p = placePortion({ itemId: `item-${String(n)}`, spot });
        const r = Math.hypot(p.x - BOWL.cx, p.y - BOWL.cy);
        expect(r + (p.size * pileScale("extra")) / 2).toBeLessThan(BOWL.rim);
      }
    }
  });

  it("runs clockwise from the top right, 360 / n apart", () => {
    for (let n = 2; n <= 6; n++) {
      const angles = spotLayout(n).map(angle);
      expect(angles[0]).toBeCloseTo(Math.PI / 6, 3);
      for (let i = 1; i < n; i++) {
        const step = ((angles[i] ?? 0) - (angles[i - 1] ?? 0) + TAU) % TAU;
        expect(step).toBeCloseTo(TAU / n, 3);
      }
    }
  });

  it("gives fewer toppings larger portions on a tighter ring", () => {
    for (let n = 2; n <= 6; n++) {
      const [a] = spotLayout(n - 1);
      const [b] = spotLayout(n);
      expect(a?.size).toBeGreaterThan(b?.size ?? Infinity);
      expect(Math.hypot((a?.x ?? 0) - 500, (a?.y ?? 0) - 500)).toBeLessThan(
        Math.hypot((b?.x ?? 0) - 500, (b?.y ?? 0) - 500),
      );
    }
  });

  it("neighbors overlap a little at most: their centers stay most of a portion apart", () => {
    for (let n = 2; n <= 6; n++) {
      const spots = spotLayout(n);
      spots.forEach((s, i) => {
        const next = spots[(i + 1) % n];
        if (!next) return;
        expect(Math.hypot(s.x - next.x, s.y - next.y)).toBeGreaterThan(s.size * 0.75);
      });
    }
  });
});
