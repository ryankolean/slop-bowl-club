// Each portion rests on a flat contact shadow lying on the food (design, The bowl > Layers), instead of
// a blurred drop shadow.
import { describe, expect, it } from "vitest";
import { CONTACT_SHADOW_FILL, contactOpacity, restShadow } from "../../src/art/geometry.ts";
import { COLOR } from "../../src/styles/tokens.ts";

describe("contact shadow", () => {
  it("lies on the food: flatter than the camera's circle, around the foot, off to the right", () => {
    const s = restShadow(100);
    expect(s.ry / s.rx).toBeLessThan(0.54);
    expect(s.cx).toBeGreaterThan(0);
    // It reaches the resting line and no further, so the strip in front meets it.
    expect(s.cy + s.ry).toBeCloseTo(0, 6);
    expect(s.cx + s.rx).toBeLessThan(50);
  });

  it("grows with the portion around the resting point", () => {
    const [a, b] = [restShadow(100), restShadow(200)];
    for (const k of ["cx", "cy", "rx", "ry"] as const) expect(b[k]).toBeCloseTo(2 * a[k], 9);
  });

  it("deepens from Light to Extra, so the portion reads from the bowl alone", () => {
    expect(contactOpacity("light")).toBeLessThan(contactOpacity("regular"));
    expect(contactOpacity("regular")).toBeLessThan(contactOpacity("extra"));
  });

  it("is painted in the art's warm brown, not black", () => {
    expect(CONTACT_SHADOW_FILL).toBe(COLOR.artLine);
  });
});
