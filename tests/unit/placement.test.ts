// Placement beyond the C6 contract: toppings run clockwise from the back, the layout is symmetrical,
// and the jitter never moves a spot. The camera limits are in bowl-camera.test.ts.
import { describe, expect, it } from "vitest";
import { placePortion, spotLayout } from "../../src/art/placement.ts";
import { CAMERA, RING } from "../../src/art/types.ts";

const TAU = 2 * Math.PI;

/** The spot's angle on the ring, clockwise from the back, with the camera's foreshortening undone. */
function angle(p: { x: number; y: number }): number {
  return (Math.atan2(p.x - RING.cx, (RING.cy - p.y) / CAMERA.tilt) + TAU) % TAU;
}

describe("spots", () => {
  it("runs clockwise from 180 / n degrees off the back, 360 / n apart", () => {
    for (let n = 2; n <= 6; n++) {
      const angles = spotLayout(n).map(angle);
      expect(angles[0]).toBeCloseTo(Math.PI / n, 3);
      for (let i = 1; i < n; i++) {
        const step = ((angles[i] ?? 0) - (angles[i - 1] ?? 0) + TAU) % TAU;
        expect(step).toBeCloseTo(TAU / n, 3);
      }
    }
  });

  it("is symmetrical left to right at every count", () => {
    for (let n = 1; n <= 6; n++) {
      const spots = spotLayout(n);
      spots.forEach((s, i) => {
        const twin = spots[n - 1 - i];
        expect(s.x + (twin?.x ?? 0)).toBeCloseTo(1000, 1);
        expect(s.y).toBeCloseTo(twin?.y ?? 0, 1);
      });
    }
  });

  it("gives fewer toppings larger portions", () => {
    for (let n = 2; n <= 6; n++) {
      expect(spotLayout(n - 1)[0]?.size).toBeGreaterThan(spotLayout(n)[0]?.size ?? Infinity);
    }
  });

  it("rests a single topping at the ring's center", () => {
    expect(spotLayout(1)).toEqual([
      { index: 0, x: RING.cx, y: RING.cy, rot: 0, size: RING.size[0] },
    ]);
  });

  it("jitters only a small tilt and the size, never the resting point", () => {
    for (let n = 1; n <= 6; n++) {
      for (const spot of spotLayout(n)) {
        const p = placePortion({ itemId: `item-${String(n)}`, spot });
        expect([p.x, p.y]).toEqual([spot.x, spot.y]);
        expect(Math.abs(p.rot)).toBeLessThanOrEqual(CAMERA.jitterDeg);
        expect(Math.abs(p.size / spot.size - 1)).toBeLessThanOrEqual(0.0401);
      }
    }
  });
});
