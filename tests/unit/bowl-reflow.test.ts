// Spot reflow plan (spec, Bowl composition; brand guide section 6, Reflow): old and new spots come
// from the pure C6 layout, so a reflow never reads the DOM.
import { describe, expect, it } from "vitest";
import { reflowPlan, spotItems } from "../../src/components/Bowl/index.ts";
import type { Bowl } from "../../src/contracts/domain.ts";

const two: Bowl = {
  base: [],
  protein: [{ id: "tofu", portion: "regular" }],
  veg: [{ id: "corn", portion: "regular" }],
  sauces: [],
};
const three: Bowl = { ...two, protein: [...two.protein, { id: "salmon", portion: "regular" }] };

describe("spot reflow", () => {
  it("glides every topping that stays to its new spot and size, and skips the new one", () => {
    const before = spotItems(two);
    const after = spotItems(three);
    const moves = reflowPlan(before, after);
    expect(moves.map((m) => m.key)).toEqual(["protein:tofu", "veg:corn"]);
    const corn = moves[1];
    const from = before[1]?.spot;
    const to = after[2]?.spot;
    expect(corn?.from).toEqual({ x: from?.x, y: from?.y });
    expect(corn?.to).toEqual({ x: to?.x, y: to?.y });
    expect(corn?.toRot).toBe(to?.rot);
    // Three toppings get smaller portions than two: it starts larger and shrinks to 1.
    expect(corn?.fromSize).toBeGreaterThan(1);
    expect(corn?.fromSize).toBeCloseTo((from?.size ?? 0) / (to?.size ?? 1), 6);
  });

  it("turns the short way round", () => {
    const six: Bowl = {
      base: [],
      protein: [{ id: "tofu", portion: "regular" }],
      veg: ["corn", "carrot", "kimchi", "romaine"].map((id) => ({
        id,
        portion: "regular" as const,
      })),
      sauces: [],
    };
    const fewer: Bowl = { ...six, protein: [] };
    for (const m of reflowPlan(spotItems(six), spotItems(fewer))) {
      expect(Math.abs(m.fromRot - m.toRot)).toBeLessThanOrEqual(180);
    }
  });

  it("does nothing when the layout is unchanged", () => {
    expect(reflowPlan(spotItems(two), spotItems(two))).toEqual([]);
  });
});
