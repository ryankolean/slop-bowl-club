// T39a (SUMMIT-529): the Rebuild mark is per bowl object, so it replays once per Rebuild and never
// for an equal bowl restored or decoded elsewhere.
import { describe, expect, it } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { clearRebuild, markRebuild, rebuildPending } from "../../src/pages/build/rebuildReplay.ts";

const bowl = (): Bowl => ({
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [],
  veg: [],
  sauces: [],
});

describe("rebuild replay mark", () => {
  it("is pending for the marked bowl until cleared", () => {
    const b = bowl();
    expect(rebuildPending(b)).toBe(false);
    markRebuild(b);
    expect(rebuildPending(b)).toBe(true);
    clearRebuild(b);
    expect(rebuildPending(b)).toBe(false);
  });

  it("never matches an equal bowl that is a different object", () => {
    markRebuild(bowl());
    expect(rebuildPending(bowl())).toBe(false);
  });
});
