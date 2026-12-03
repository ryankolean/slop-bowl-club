import { describe, expect, it } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { groceryList } from "../../src/lib/grocery.ts";

const AIOLI = ["s-mayo", "s-lemon", "s-garlic"];
const CHIPOTLE_MAYO = ["s-mayo", "s-chipotle", "s-lime", "s-garlic"];
const bowl = (b: Partial<Bowl>): Bowl => ({
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-breast", portion: "regular" }],
  veg: [],
  sauces: [AIOLI],
  ...b,
});

describe("grocery list", () => {
  it("sums an ingredient picked twice into one line of grams", () => {
    const b = bowl({
      base: [
        { id: "rice-jasmine", portion: "light" },
        { id: "rice-jasmine", portion: "regular" },
      ],
    });
    // 38 g + 75 g per bowl, two servings.
    expect(groceryList(b, 2).filter((l) => l.id === "rice-jasmine")).toEqual([
      { section: "pantry", id: "rice-jasmine", name: "Jasmine rice", qty: "226 g" },
    ]);
  });

  it("adds up a component that two sauces share", () => {
    // Three servings of garlic: 3 x 40 / 41.8 = 2.87 rounds to 3 cloves in chipotle mayo, and
    // 3 x 40 / 31.8 = 3.77 rounds to 4 cloves in the aioli.
    const garlic = groceryList(bowl({ sauces: [CHIPOTLE_MAYO, AIOLI] }), 3).find(
      (l) => l.id === "s-garlic",
    );
    expect(garlic?.qty).toBe("7 cloves");
  });

  it("keeps first-seen order inside a section", () => {
    const b = bowl({ sauces: [["s-kewpie", "s-sriracha", "s-lime"]] });
    const pantry = groceryList(b, 1)
      .filter((l) => l.section === "pantry")
      .map((l) => l.id);
    expect(pantry).toEqual(["rice-jasmine", "s-kewpie", "s-sriracha"]);
  });
});
