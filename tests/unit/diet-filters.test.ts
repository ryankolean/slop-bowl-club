// Edges the C4 contract leaves open: partial bowls mid-build, the rng salt, and deriveBowl as the
// sum of the shared helpers (so the Reveal, the live panel and the golden file stay in sync).
import { describe, expect, it } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { CodecError, encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { bowlAllergens, bowlDiet, bowlFamily } from "../../src/lib/diet.ts";
import { pickGrams } from "../../src/lib/grams.ts";
import { bowlMacros } from "../../src/lib/macros.ts";
import { bowlName } from "../../src/lib/name.ts";
import { seedFrom } from "../../src/lib/rng.ts";

const empty: Bowl = { base: [], protein: [], veg: [], sauces: [] };

describe("diet on a bowl mid-build", () => {
  it("treats an empty bowl as vegan with no allergens", () => {
    expect(bowlDiet(empty)).toBe("vegan");
    expect(bowlAllergens(empty)).toEqual([]);
  });

  it("skips ids the catalog does not know", () => {
    const bowl: Bowl = { ...empty, base: [{ id: "nope", portion: "regular" }], sauces: [["x"]] };
    expect(bowlDiet(bowl)).toBe("vegan");
    expect(bowlAllergens(bowl)).toEqual([]);
  });

  it("refuses a family without a protein", () => {
    expect(() => bowlFamily(empty)).toThrow(/protein/);
  });
});

describe("seedFrom salt", () => {
  it("hashes code, a colon, then the salt", () => {
    expect(seedFrom("abc", "name")).toBe(seedFrom("abc:name"));
  });
});

describe("deriveBowl", () => {
  it("is the shared helpers put together", () => {
    for (const a of ARCHETYPES) {
      const d = deriveBowl(a.bowl);
      expect(d.grams, a.slug).toEqual(pickGrams(a.bowl));
      expect(d.macros, a.slug).toEqual(bowlMacros(a.bowl));
      expect(d.name, a.slug).toBe(bowlName(a.bowl));
      expect(d.family, a.slug).toBe(bowlFamily(a.bowl));
    }
  });

  it("names the same bowl the same after a round trip through its code", () => {
    const bowl = ARCHETYPES[0]?.bowl as Bowl;
    expect(encode(bowl)).toBe(encode(structuredClone(bowl)));
    expect(deriveBowl(structuredClone(bowl)).name).toBe(deriveBowl(bowl).name);
  });

  it("rejects a bowl that breaks the selection rules", () => {
    expect(() => deriveBowl(empty)).toThrow(CodecError);
  });
});
