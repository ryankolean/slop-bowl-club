// T24 placement beyond the C6 contract: every form and portion keeps its pieces inside the area at
// every wedge count, and frames cycle so the atlas's cutouts all show.
import { describe, expect, it } from "vitest";
import type { Form, Portion } from "../../src/contracts/domain.ts";
import { pieceCount, placePieces, wedgeLayout } from "../../src/art/placement.ts";
import { PIECE_BASE } from "../../src/art/types.ts";

const FORMS: Form[] = ["grain", "chunk", "slice", "shred", "round", "floret"];
const PORTIONS: Portion[] = ["light", "regular", "extra"];
const TAU = 2 * Math.PI;

function polar(p: { x: number; y: number }) {
  return {
    r: Math.hypot(p.x - 500, p.y - 500),
    theta: (Math.atan2(p.x - 500, 500 - p.y) + TAU) % TAU,
  };
}

describe("placePieces", () => {
  it("keeps every piece body inside its wedge for 1 to 6 wedges", () => {
    for (let n = 1; n <= 6; n++) {
      for (const w of wedgeLayout(n)) {
        for (const form of FORMS) {
          for (const portion of PORTIONS) {
            const pieces = placePieces({
              itemId: `item-${form}`,
              areaIndex: w.index,
              area: w,
              form,
              portion,
              frames: 6,
            });
            expect(pieces).toHaveLength(pieceCount(form, portion));
            for (const p of pieces) {
              const { r, theta } = polar(p);
              const half = (PIECE_BASE * p.scale) / 2;
              expect(r - half).toBeGreaterThanOrEqual(w.r0 - 1e-6);
              expect(r + half).toBeLessThanOrEqual(w.r1 + 1e-6);
              expect(theta).toBeGreaterThanOrEqual(w.start - 1e-9);
              expect(theta).toBeLessThanOrEqual(w.end + 1e-9);
            }
          }
        }
      }
    }
  });

  it("splits floor halves at the vertical center line", () => {
    for (const half of ["floor-left", "floor-right"] as const) {
      const pieces = placePieces({
        itemId: "rice-jasmine",
        areaIndex: half === "floor-left" ? 0 : 1,
        area: half,
        form: "grain",
        portion: "extra",
        frames: 4,
      });
      for (const p of pieces) {
        if (half === "floor-left") expect(p.x).toBeLessThan(500);
        else expect(p.x).toBeGreaterThan(500);
        expect(polar(p).r).toBeLessThanOrEqual(400);
      }
    }
  });

  it("cycles through the atlas frames", () => {
    const pieces = placePieces({
      itemId: "tofu",
      areaIndex: 2,
      area: wedgeLayout(3)[2] ?? "floor-full",
      form: "chunk",
      portion: "regular",
      frames: 4,
    });
    expect(new Set(pieces.map((p) => p.frame)).size).toBe(4);
  });

  it("places nothing without an atlas", () => {
    expect(
      placePieces({
        itemId: "tofu",
        areaIndex: 0,
        area: "floor-full",
        form: "chunk",
        portion: "regular",
        frames: 0,
      }),
    ).toEqual([]);
  });
});
