// T59: each portion sits on a tight contact shadow in bowl space instead of a blurred drop shadow
// (brand guide section 7, Plating: tucked into the rice).
import { describe, expect, it } from "vitest";
import { contactShadow } from "../../src/art/geometry.ts";
import { COLOR } from "../../src/styles/tokens.ts";
import { CONTACT_SHADOW_FILL } from "../../src/art/geometry.ts";

describe("contactShadow", () => {
  it("at Regular is a third of the size wide and a quarter tall, offset to the lower right", () => {
    const s = contactShadow(96, "regular");
    expect(s.rx).toBeCloseTo(32, 6);
    expect(s.ry).toBeCloseTo(24, 6);
    expect(s.cx).toBeCloseTo(4, 6);
    expect(s.cy).toBeCloseTo(6, 6);
    expect(s.opacity).toBe(0.2);
  });

  it("grows and deepens from Light to Extra, so the portion reads from the bowl alone", () => {
    const [l, r, e] = (["light", "regular", "extra"] as const).map((p) => contactShadow(60, p));
    expect(l?.rx).toBeLessThan(r?.rx ?? 0);
    expect(r?.rx).toBeLessThan(e?.rx ?? 0);
    expect(l?.opacity).toBeLessThan(r?.opacity ?? 0);
    expect(r?.opacity).toBeLessThan(e?.opacity ?? 0);
  });

  it("is painted in the warm ink, not black", () => {
    expect(CONTACT_SHADOW_FILL).toBe(COLOR.ink2);
  });
});
