// Spec: Sauce station, Name recognition. Every preset must resolve to itself, and to itself
// with any one extra component, except where the spec's tie-break hands the sauce to another
// preset. Those exceptions were derived by hand from the catalog and are pinned here.
import { describe, expect, it } from "vitest";
import { PRESETS, SAUCE_COMPONENTS } from "../../src/data/index.ts";
import { matchPreset, sauceName } from "../../src/lib/matcher.ts";

// preset id + extra component id -> the preset the spec rules pick instead.
const TIE_BREAK_WINNERS: Record<string, string> = {
  // Same size, both one extra: Garlic aioli comes first in the catalog.
  "lemon-tahini+s-mayo": "garlic-aioli",
  // Same size, both one extra: Yogurt ranch comes first in the catalog.
  "buffalo-ranch+s-pickle-brine": "yogurt-ranch",
};

describe("preset recognition", () => {
  it("has 20 presets to check", () => {
    expect(PRESETS).toHaveLength(20);
  });

  it("recognizes every preset as itself, in any component order", () => {
    for (const preset of PRESETS) {
      const parts = preset.components;
      const rotated = [...parts.slice(1), parts[0] ?? ""];
      for (const order of [parts, [...parts].reverse(), rotated]) {
        expect(matchPreset(order)?.id, preset.id).toBe(preset.id);
        expect(sauceName(order), preset.id).toBe(preset.name);
      }
    }
  });

  it("recognizes every preset plus any one extra component, by the spec's tie-break", () => {
    const seen = new Set<string>();
    for (const preset of PRESETS) {
      for (const extra of SAUCE_COMPONENTS) {
        if (preset.components.includes(extra.id)) continue;
        const key = `${preset.id}+${extra.id}`;
        const expected = TIE_BREAK_WINNERS[key] ?? preset.id;
        if (key in TIE_BREAK_WINNERS) seen.add(key);
        const sauce = [extra.id, ...preset.components];
        expect(matchPreset(sauce)?.id, key).toBe(expected);
        expect(matchPreset([...sauce].reverse())?.id, key).toBe(expected);
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(TIE_BREAK_WINNERS).sort());
  });

  it("does not recognize a preset missing any one of its components", () => {
    for (const preset of PRESETS) {
      for (const dropped of preset.components) {
        const sauce = preset.components.filter((c) => c !== dropped);
        expect(matchPreset(sauce)?.id, `${preset.id}-${dropped}`).not.toBe(preset.id);
      }
    }
  });

  it("ignores duplicate and unknown component ids", () => {
    expect(matchPreset(["s-kewpie", "s-sriracha", "s-lime", "s-lime"])?.id).toBe("spicy-mayo");
    expect(matchPreset(["s-kewpie", "s-sriracha", "s-lime", "s-nope"])?.id).toBe("spicy-mayo");
  });
});
