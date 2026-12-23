// Contract C4, colormix.ts (T15). Spec: Sauce station. The cup color is the components' colors
// mixed like paint: a geometric mean weighted by colorWeight in linear light (IEC 61966-2-1), as
// lowercase "#rrggbb". The style (drizzle or dollop) comes from the base component.
import { describe, expect } from "vitest";
import * as C from "../../src/lib/colormix.ts";
import { contractIt } from "./helpers.ts";

const HEX = /^#[0-9a-f]{6}$/;

describe("C4 mixColor", () => {
  contractIt(C, "returns a lone component's own color", () => {
    expect(C.mixColor(["s-mayo"])).toBe("#f4ecd2");
    expect(C.mixColor(["s-soy"])).toBe("#4a2a14");
  });

  contractIt(C, "mixes by colorWeight like pigment in linear light", () => {
    // Mayo #f4ecd2 (weight 3) and sriracha #d8321e (weight 2).
    expect(C.mixColor(["s-mayo", "s-sriracha"])).toBe("#e88367");
    // Kewpie (3), sriracha (2), lime (0.3).
    expect(C.mixColor(["s-kewpie", "s-sriracha", "s-lime"])).toBe("#e5835e");
    // Soy (6) and garlic (0.2): the heavy base dominates.
    expect(C.mixColor(["s-soy", "s-garlic"])).toBe("#4d2d16");
  });

  contractIt(C, "is lowercase #rrggbb and ignores component order", () => {
    const sauce = ["s-yogurt", "s-buffalo", "s-dill", "s-garlic", "s-onion-powder"];
    const color = C.mixColor(sauce);
    expect(color).toMatch(HEX);
    expect(C.mixColor([...sauce].reverse())).toBe(color);
    expect(color).not.toBe(C.mixColor(["s-yogurt"]));
  });
});

describe("C4 sauceStyle", () => {
  contractIt(C, "takes the style of the base component", () => {
    expect(C.sauceStyle(["s-kewpie", "s-sriracha", "s-lime"])).toBe("drizzle");
    expect(C.sauceStyle(["s-yogurt", "s-lemon", "s-garlic", "s-dill", "s-cucumber"])).toBe(
      "dollop",
    );
  });

  contractIt(C, "finds the base wherever it sits in the sauce", () => {
    expect(C.sauceStyle(["s-lime", "s-cilantro", "s-salsa-verde"])).toBe("dollop");
    expect(C.sauceStyle(["s-honey", "s-soy"])).toBe("drizzle");
  });

  contractIt(C, "gives every base component's style to a one-component sauce", () => {
    expect(C.sauceStyle(["s-sour-cream"])).toBe("dollop");
    expect(C.sauceStyle(["s-tahini"])).toBe("drizzle");
    expect(C.sauceStyle(["s-honey-base"])).toBe("drizzle");
  });
});
