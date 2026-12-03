// T24 wedge reflow plan (T19 spike, adjustment 1): old and new placements come from the pure C6
// layout, so a reflow never reads the DOM.
import { describe, expect, it } from "vitest";
import { placePieces } from "../../src/art/placement.ts";
import { reflowPlan, wedgeItems } from "../../src/components/Bowl/index.ts";
import type { Bowl } from "../../src/contracts/domain.ts";

// Placeholders have no atlas, so give every wedge 4 frames to get pieces to move.
const withPieces = (bowl: Bowl) =>
  wedgeItems(bowl).map((w) => ({
    ...w,
    placements: placePieces({
      itemId: w.id,
      areaIndex: w.index,
      area: w.wedge,
      form: w.form,
      portion: w.portion,
      frames: 4,
    }),
  }));

const two: Bowl = {
  base: [],
  protein: [{ id: "tofu", portion: "regular" }],
  veg: [{ id: "corn", portion: "regular" }],
  sauces: [],
};
const three: Bowl = { ...two, protein: [...two.protein, { id: "salmon", portion: "regular" }] };

describe("wedge reflow", () => {
  it("moves every wedge that stays from its old place to its new one, and skips the new wedge", () => {
    const moves = reflowPlan(withPieces(two), withPieces(three));
    expect(moves.map((m) => m.key)).toEqual(["protein:tofu", "veg:corn"]);
    const corn = moves[1];
    // Corn goes from the second of two wedges (mid 270 deg) to the third of three (mid 300 deg).
    expect(corn?.pileFromDeg).toBeCloseTo(-30, 6);
    expect(corn?.pieces.map((p) => p.from)).toEqual(withPieces(two)[1]?.placements);
    expect(corn?.pieces.map((p) => p.to)).toEqual(withPieces(three)[2]?.placements);
    expect(corn?.pieces.length).toBeGreaterThan(0);
  });

  it("turns the short way round", () => {
    const one: Bowl = { ...two, veg: [] };
    const moves = reflowPlan(withPieces(two), withPieces(one));
    // Tofu goes from mid 90 deg to the whole ring (mid 180 deg): -90, not +270.
    expect(moves[0]?.pileFromDeg).toBeCloseTo(-90, 6);
  });

  it("does nothing when the layout is unchanged", () => {
    expect(reflowPlan(withPieces(two), withPieces(two))).toEqual([]);
  });
});
