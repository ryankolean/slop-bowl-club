// Spec: Sauce station, Name recognition. A sauce no preset matches gets a name from its base and
// its two dominant flavors (most default grams, so most of the 40 g sauce).
import { describe, expect, it } from "vitest";
import { PRESETS } from "../../src/data/index.ts";
import { matchPreset, sauceName } from "../../src/lib/matcher.ts";
import { mixColor, sauceStyle } from "../../src/lib/colormix.ts";

describe("generated sauce names", () => {
  it("leads with the two heaviest flavors, then the base", () => {
    // Lime 15 g outweighs garlic 3 g.
    expect(sauceName(["s-yogurt", "s-garlic", "s-lime"])).toBe("Lime-garlic yogurt sauce");
    // Lime 15 g, then chili flakes 0.9 g beats cumin 0.5 g.
    expect(sauceName(["s-tahini", "s-lime", "s-cumin", "s-chili-flakes"])).toBe(
      "Lime-chili flake tahini sauce",
    );
  });

  it("uses one flavor or none when that is all there is", () => {
    expect(sauceName(["s-tahini", "s-lime"])).toBe("Lime tahini sauce");
    expect(sauceName(["s-soy"])).toBe("Soy sauce");
    expect(sauceName(["s-peanut-butter"])).toBe("Peanut butter sauce");
  });

  it("never reuses a preset's name", () => {
    const names = new Set(PRESETS.map((p) => p.name));
    expect(names.has(sauceName(["s-peanut-butter"]))).toBe(false);
    expect(names.has(sauceName(["s-salsa-verde"]))).toBe(false);
  });

  it("names a sauce without a base from its flavors, and an empty one playfully", () => {
    expect(sauceName(["s-lime"])).toBe("Lime sauce");
    expect(sauceName([])).toBe("Mystery sauce");
    expect(matchPreset([])).toBeNull();
  });

  it("gives an empty or baseless sauce safe defaults for color and style", () => {
    expect(mixColor([])).toBe("#000000");
    expect(sauceStyle(["s-lime"])).toBe("drizzle");
  });
});
