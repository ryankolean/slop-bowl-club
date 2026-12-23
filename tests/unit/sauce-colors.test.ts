// T75: a sauce mixes like paint, so dark pastes are not washed out by pale parts. The targets are
// the colors the owner approved from the comparison sheet.
import { describe, expect, it } from "vitest";
import { PRESETS, SAUCE_COMPONENTS } from "../../src/data/index.ts";
import { presetComponents } from "../../src/data/presets.ts";
import { mixColor } from "../../src/lib/colormix.ts";

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Relative luminance (WCAG), the measure of how light a color looks.
function lightness(hex: string): number {
  const [r = 0, g = 0, b = 0] = channels(hex).map((byte) => {
    const v = byte / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const TARGETS = {
  "spicy-mayo": "#e5835e",
  "gochujang-mayo": "#d06a56",
  "yum-yum": "#da7661",
  "chipotle-mayo": "#bd8561",
  "garlic-aioli": "#f4ebc6",
  "chipotle-crema": "#c08a52",
  tzatziki: "#e8ebca",
  "yogurt-ranch": "#eaead0",
  "buffalo-ranch": "#e7a672",
  "lemon-tahini": "#dcbf8a",
  "peanut-sauce": "#c86d33",
  teriyaki: "#65401c",
  "gochujang-glaze": "#76381c",
  "honey-garlic": "#623d1b",
  "sesame-ginger": "#65401b",
  "orange-glaze": "#6a401a",
  "hot-honey": "#d68325",
  "chili-crisp-lime": "#5d2d15",
} as const;

// Cilantro is in both, so they have no fixed value: they only have to read green.
const GREEN = ["cilantro-lime", "salsa-verde"];

describe("sauce colors", () => {
  it("has an expectation for every preset", () => {
    expect([...Object.keys(TARGETS), ...GREEN].sort()).toEqual(PRESETS.map((p) => p.id).sort());
  });

  it.each(Object.entries(TARGETS))("mixes %s to %s within 2 per channel", (id, target) => {
    const got = channels(mixColor(presetComponents(id)));
    const off = channels(target).map((want, i) => Math.abs(want - (got[i] ?? 0)));
    expect(Math.max(...off), mixColor(presetComponents(id))).toBeLessThanOrEqual(2);
  });

  it.each(GREEN)("keeps %s green", (id) => {
    const [r = 0, g = 0, b = 0] = channels(mixColor(presetComponents(id)));
    expect(g, mixColor(presetComponents(id))).toBeGreaterThan(Math.max(r, b));
  });

  it("keeps mayo and ketchup pink, and gochujang turns them red", () => {
    expect(mixColor(["s-mayo", "s-ketchup"])).toBe("#de7866");
    expect(mixColor(["s-mayo", "s-ketchup", "s-gochujang"])).toBe("#cd5043");
  });

  it("makes teriyaki less than half as light as the tan it used to be", () => {
    expect(lightness(mixColor(presetComponents("teriyaki")))).toBeLessThan(
      lightness("#a98852") / 2,
    );
  });

  it("returns every lone component's own color", () => {
    for (const c of SAUCE_COMPONENTS) expect(mixColor([c.id]), c.id).toBe(c.color);
  });

  it("ignores order and duplicates", () => {
    for (const { components } of PRESETS) {
      const color = mixColor(components);
      expect(mixColor([...components].reverse())).toBe(color);
      expect(mixColor([...components, ...components])).toBe(color);
    }
  });
});
