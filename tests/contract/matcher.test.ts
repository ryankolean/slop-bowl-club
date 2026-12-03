// Contract C4, matcher.ts (T15). Spec: Sauce station, Name recognition. A sauce matches a preset
// when all preset components are present with at most one extra. Tie-break: most matched, then
// fewest extras, then catalog order. No match gives a generated "<Flavor>-<flavor> <base> sauce".
import { describe, expect } from "vitest";
import { PRESETS } from "../../src/data/index.ts";
import * as Mt from "../../src/lib/matcher.ts";
import { contractIt } from "./helpers.ts";

const SPICY_MAYO = ["s-kewpie", "s-sriracha", "s-lime"];
// Not a preset: no preset uses tahini with lime and cumin.
const CUSTOM = ["s-tahini", "s-lime", "s-cumin", "s-chili-flakes"];

describe("C4 matchPreset", () => {
  contractIt(Mt, "resolves every preset to itself, in any component order", () => {
    for (const preset of PRESETS) {
      expect(Mt.matchPreset(preset.components)?.id, preset.id).toBe(preset.id);
      expect(Mt.matchPreset([...preset.components].reverse())?.id, preset.id).toBe(preset.id);
      expect(Mt.sauceName(preset.components)).toBe(preset.name);
    }
  });

  contractIt(Mt, "allows one extra component but not two", () => {
    expect(Mt.matchPreset([...SPICY_MAYO, "s-garlic"])?.id).toBe("spicy-mayo");
    expect(Mt.matchPreset([...SPICY_MAYO, "s-garlic", "s-ginger"])).toBeNull();
    expect(Mt.matchPreset(["s-kewpie", "s-sriracha"])).toBeNull();
  });

  contractIt(Mt, "breaks a full tie by catalog order", () => {
    // Yogurt ranch and Buffalo ranch each match 5 with 1 extra; Yogurt ranch comes first.
    const both = [
      "s-yogurt",
      "s-buffalo",
      "s-pickle-brine",
      "s-dill",
      "s-garlic",
      "s-onion-powder",
    ];
    expect(Mt.matchPreset(both)?.id).toBe("yogurt-ranch");
    expect(Mt.sauceName(both)).toBe("Yogurt ranch");
  });
});

describe("C4 sauceName", () => {
  contractIt(Mt, "generates a '<flavor> <base> sauce' name when no preset matches", () => {
    const name = Mt.sauceName(CUSTOM);
    expect(Mt.matchPreset(CUSTOM)).toBeNull();
    expect(name).toMatch(/^\S.* sauce$/);
    expect(name.toLowerCase()).toContain("tahini");
    expect(PRESETS.map((x) => x.name)).not.toContain(name);
  });

  contractIt(Mt, "names a sauce the same whatever its component order", () => {
    // The codec sorts components by code, so a shared sauce comes back in a different order.
    expect(Mt.sauceName([...CUSTOM].reverse())).toBe(Mt.sauceName(CUSTOM));
    expect(Mt.sauceName([...SPICY_MAYO, "s-garlic"])).toBe("Spicy mayo");
  });

  contractIt(Mt, "names two different custom sauces differently", () => {
    const yogurt = ["s-yogurt", "s-garlic", "s-lime"];
    expect(Mt.sauceName(yogurt)).not.toBe(Mt.sauceName(CUSTOM));
    expect(Mt.sauceName(yogurt).toLowerCase()).toContain("yogurt");
  });
});
