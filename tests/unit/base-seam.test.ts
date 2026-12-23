// Two bases share the bowl half and half. Each is masked by a white-to-black gradient across the
// seam, and the gradient's end colors run on to the canvas edges, so its direction decides whether a
// base shows on its own half or hides there.
import { describe, expect, it } from "vitest";
import { seamGradient } from "../../src/art/geometry.ts";
import { BOWL } from "../../src/art/types.ts";

/** How much of a base shows at `x`: the first stop is white (1), the second black (0). */
function shownAt(half: "left" | "right", x: number): number {
  const { x1, x2 } = seamGradient(half);
  return 1 - Math.min(1, Math.max(0, (x - x1) / (x2 - x1)));
}

describe("the seam between two bases", () => {
  it("shows each base on its own half and hides it on the other", () => {
    const left = BOWL.cx - 200;
    const right = BOWL.cx + 200;
    expect([shownAt("left", left), shownAt("left", right)]).toEqual([1, 0]);
    expect([shownAt("right", left), shownAt("right", right)]).toEqual([0, 1]);
  });

  it("cross-fades: the two halves add up to a full base everywhere", () => {
    for (let x = BOWL.cx - 6; x <= BOWL.cx + 6; x++) {
      expect(shownAt("left", x) + shownAt("right", x)).toBeCloseTo(1);
    }
  });
});
