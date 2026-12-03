// Contract C4, diet.ts (T16). Spec: Diet and allergens. A bowl's diet is the least permissive of
// its parts (sauce components included); its allergens are the union, in ALLERGENS order. The
// mask sets bit i for ALLERGENS[i]. The family is the first protein's.
import { describe, expect } from "vitest";
import type { Bowl, Pick } from "../../src/contracts/domain.ts";
import { ALLERGENS } from "../../src/contracts/constants.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import * as D from "../../src/lib/diet.ts";
import { contractIt } from "./helpers.ts";

const p = (id: string): Pick => ({ id, portion: "regular" });
const archetype = (slug: string): Bowl => {
  const a = ARCHETYPES.find((x) => x.slug === slug);
  if (!a) throw new Error(slug);
  return a.bowl;
};
const SALSA_VERDE = ["s-salsa-verde", "s-lime", "s-cilantro"];
const VEGAN: Bowl = {
  base: [p("rice-jasmine")],
  protein: [p("tofu")],
  veg: [p("corn")],
  sauces: [SALSA_VERDE],
};

describe("C4 bowlDiet", () => {
  contractIt(D, "is vegan only when every part is vegan", () => {
    expect(D.bowlDiet(VEGAN)).toBe("vegan");
    expect(D.bowlDiet({ ...VEGAN, protein: [p("tofu"), p("chicken-breast")] })).toBe("omni");
  });

  contractIt(D, "counts sauce components", () => {
    // Kewpie is vegetarian (egg), so a tofu bowl with spicy mayo is vegetarian.
    expect(D.bowlDiet({ ...VEGAN, sauces: [["s-kewpie", "s-sriracha", "s-lime"]] })).toBe(
      "vegetarian",
    );
    expect(D.bowlDiet({ ...VEGAN, sauces: [SALSA_VERDE, ["s-honey-base"]] })).toBe("vegetarian");
  });

  contractIt(D, "takes the least permissive part across all steps", () => {
    expect(D.bowlDiet({ ...VEGAN, protein: [p("eggs")] })).toBe("vegetarian");
    expect(D.bowlDiet({ ...VEGAN, veg: [p("corn"), p("kimchi")] })).toBe("omni");
    expect(D.bowlDiet(archetype("peanut-tofu"))).toBe("vegetarian");
  });
});

describe("C4 bowlAllergens", () => {
  contractIt(D, "is the union in ALLERGENS order", () => {
    // Spicy tuna: tuna (fish), edamame (soy), Kewpie (egg).
    expect(D.bowlAllergens(archetype("spicy-tuna"))).toEqual(["soy", "egg", "fish"]);
  });

  contractIt(D, "lists each allergen once", () => {
    // Tofu (soy), soy sauce (soy, gluten), gochujang (soy, gluten), sesame oil (sesame).
    const bowl = { ...VEGAN, sauces: [["s-soy", "s-gochujang", "s-sesame-oil"]] };
    expect(D.bowlAllergens(bowl)).toEqual(["sesame", "soy", "gluten"]);
  });

  contractIt(D, "includes sauce allergens and is empty only when nothing carries one", () => {
    const plain: Bowl = { ...VEGAN, protein: [p("chicken-breast")] };
    expect(D.bowlAllergens(plain)).toEqual([]);
    expect(D.bowlAllergens({ ...plain, sauces: [["s-peanut-butter"]] })).toEqual(["peanut"]);
  });
});

describe("C4 allergenMask", () => {
  contractIt(D, "sets bit i for ALLERGENS[i]", () => {
    expect(D.allergenMask(["peanut"])).toBe(1);
    expect(D.allergenMask(["shellfish"])).toBe(256);
    expect(D.allergenMask(["soy", "egg", "fish"])).toBe(8 + 64 + 128);
  });

  contractIt(D, "gives 0 for none and 511 for all nine", () => {
    expect(D.allergenMask([])).toBe(0);
    expect(D.allergenMask([...ALLERGENS])).toBe(511);
  });

  contractIt(D, "does not depend on list order", () => {
    expect(D.allergenMask(["fish", "sesame"])).toBe(D.allergenMask(["sesame", "fish"]));
    expect(D.allergenMask(["fish", "sesame"])).toBe(4 + 128);
  });
});

describe("C4 bowlFamily", () => {
  contractIt(D, "is the first protein's family", () => {
    expect(D.bowlFamily(archetype("taco"))).toBe("beef");
    expect(D.bowlFamily(archetype("breakfast-smash"))).toBe("eggs-dairy");
  });

  contractIt(D, "follows pick order", () => {
    const bowl = { ...VEGAN, protein: [p("beans-black"), p("beef-ground")] };
    expect(D.bowlFamily(bowl)).toBe("beans-legumes");
    expect(D.bowlFamily({ ...bowl, protein: [p("beef-ground"), p("beans-black")] })).toBe("beef");
  });

  contractIt(D, "covers plant and seafood families", () => {
    expect(D.bowlFamily(VEGAN)).toBe("soy-seitan");
    expect(D.bowlFamily(archetype("teriyaki-salmon"))).toBe("seafood");
  });
});
