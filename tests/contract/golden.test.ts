// Contract C4 golden file and the spec's Macro sanity rule. These run against the golden file
// itself (no src/lib), so they pass today: every archetype at Regular, 1 serving, has
// 450 <= kcal <= 800, and the file matches what scripts/contract/golden.mjs generates now.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ALLERGENS, PROTEIN_FAMILIES } from "../../src/contracts/constants.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import golden from "./golden-archetypes.json" with { type: "json" };

const script = fileURLToPath(new URL("../../scripts/contract/golden.mjs", import.meta.url));

describe("C4 golden archetypes", () => {
  it("holds every archetype at Regular, 1 serving, between 450 and 800 kcal", () => {
    expect(golden.archetypes.map((a) => a.slug)).toEqual(ARCHETYPES.map((a) => a.slug));
    for (const a of golden.archetypes) {
      expect(a.macros.kcal, a.slug).toBeGreaterThanOrEqual(450);
      expect(a.macros.kcal, a.slug).toBeLessThanOrEqual(800);
    }
    for (const a of ARCHETYPES) {
      const picks = [...a.bowl.base, ...a.bowl.protein, ...a.bowl.veg];
      expect(
        picks.every((x) => x.portion === "regular"),
        a.slug,
      ).toBe(true);
    }
  });

  it("is what golden.mjs generates from the current catalog and constants", () => {
    const out = execFileSync(process.execPath, [script, "--check"], { encoding: "utf8" });
    expect(out).toContain("up to date");
  });

  it("has consistent fields: mask matches allergens, valid family, codes unique", () => {
    for (const a of golden.archetypes) {
      const mask = a.allergens.reduce((m, x) => m | (1 << ALLERGENS.indexOf(x as never)), 0);
      expect(a.mask, a.slug).toBe(mask);
      expect(PROTEIN_FAMILIES, a.slug).toContain(a.family);
      expect(a.code, a.slug).toMatch(/^[A-Za-z0-9_-]+$/);
    }
    expect(new Set(golden.archetypes.map((a) => a.code)).size).toBe(golden.archetypes.length);
  });
});
