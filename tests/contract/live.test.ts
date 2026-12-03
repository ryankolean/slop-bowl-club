// Contract C4, live.ts (T14). liveBowl feeds the protein meter and the bowl while it is being
// built, so it works on partial bowls (no encode) and agrees with deriveBowl on full ones.
import { describe, expect } from "vitest";
import type { Bowl, Pick } from "../../src/contracts/domain.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import * as L from "../../src/lib/live.ts";
import { contractIt } from "./helpers.ts";
import golden from "./golden-archetypes.json" with { type: "json" };

const p = (id: string): Pick => ({ id, portion: "regular" });
const EMPTY: Bowl = { base: [], protein: [], veg: [], sauces: [] };

describe("C4 liveBowl", () => {
  contractIt(L, "handles an empty bowl and a bowl with one pick", () => {
    expect(L.liveBowl(EMPTY)).toEqual({
      macros: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
      grams: { base: [], protein: [], veg: [] },
      sauces: [],
    });
    const rice = L.liveBowl({ ...EMPTY, base: [p("rice-jasmine")] });
    expect(rice.grams).toEqual({ base: [150], protein: [], veg: [] });
    // 150 g jasmine rice at 130 kcal and 2.7 g protein per 100 g.
    expect(rice.macros.kcal).toBeCloseTo(195, 6);
    expect(rice.macros.protein).toBeCloseTo(4.05, 6);
  });

  contractIt(L, "counts a protein with no base yet, and a sauce with no other picks", () => {
    const chicken = L.liveBowl({ ...EMPTY, protein: [p("chicken-breast")] });
    expect(chicken.grams.protein).toEqual([160]);
    expect(chicken.macros.protein).toBeCloseTo(49.6, 6);
    const sauce = L.liveBowl({ ...EMPTY, sauces: [["s-kewpie", "s-sriracha", "s-lime"]] });
    expect(sauce.sauces.map((s) => [s.name, s.presetId, s.style])).toEqual([
      ["Spicy mayo", "spicy-mayo", "drizzle"],
    ]);
    expect(sauce.macros.kcal).toBeCloseTo((109.6 * 40) / 33, 6);
  });

  contractIt(L, "agrees with the golden grams and sauce names on full archetypes", () => {
    for (const g of golden.archetypes) {
      const bowl = ARCHETYPES.find((a) => a.slug === g.slug)?.bowl ?? EMPTY;
      const live = L.liveBowl(bowl);
      expect(live.grams, g.slug).toEqual(g.grams);
      expect(
        live.sauces.map((s) => s.name),
        g.slug,
      ).toEqual(g.sauces);
      expect(Math.round(live.macros.kcal), g.slug).toBe(g.macros.kcal);
    }
  });
});
