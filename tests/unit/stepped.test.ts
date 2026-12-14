// T60: the stepping helper (design section 1) and the seeded variation (section 2).
import { describe, expect, it } from "vitest";
import { gsap } from "../../src/motion/gsap";
import { DRAWING, stepped, variation } from "../../src/motion/stepped";

function probe(rate: number, duration: number) {
  const v = { x: 0 };
  const inner = gsap.timeline();
  inner.to(v, { x: 100, duration, ease: "power2.in" });
  const outer = gsap.timeline({ paused: true });
  outer.add(stepped(inner, rate), 0);
  const at = (t: number) => {
    outer.time(t);
    return v.x;
  };
  return { at, outer };
}

describe("stepped", () => {
  it("a drawing on 2s is 83 ms and on 3s is 125 ms", () => {
    expect(DRAWING.on2).toBeCloseTo(1 / 12, 9);
    expect(DRAWING.on3).toBeCloseTo(1 / 8, 9);
  });

  it("holds each drawing and only changes the picture on drawing boundaries", () => {
    const { at } = probe(DRAWING.on2, 0.25);
    // Jump-start, as the demo: the first drawing shows at once, each held one drawing.
    expect(at(0)).toBe(0);
    expect(at(0.01)).toBeGreaterThan(0);
    expect(at(0.01)).toBe(at(0.08));
    expect(at(0.09)).toBeGreaterThan(at(0.08));
    expect(at(0.09)).toBe(at(0.16));
    expect(at(0.17)).toBe(100);
  });

  it("keeps the eased curve's positions and lasts the inner duration", () => {
    const { at, outer } = probe(DRAWING.on2, 0.25);
    expect(outer.duration()).toBeCloseTo(0.25, 6);
    // The first of 3 drawings is one third of the way; GSAP's power2.in is a cubic.
    expect(at(0.01)).toBeCloseTo(100 / 27, 3);
    expect(at(0.09)).toBeCloseTo((100 * 8) / 27, 3);
    expect(at(0.25)).toBe(100);
  });

  it("always draws at least one step", () => {
    const { at, outer } = probe(DRAWING.on3, 0.02);
    expect(outer.duration()).toBeCloseTo(0.02, 6);
    expect(at(0.02)).toBe(100);
  });
});

describe("variation", () => {
  it("is seeded by the item and the spot, within ±8% and ±4 degrees", () => {
    for (let i = 0; i < 12; i++) {
      const v = variation("chicken-thigh", i);
      expect(v).toEqual(variation("chicken-thigh", i));
      expect(v.k).toBeGreaterThanOrEqual(0.92);
      expect(v.k).toBeLessThanOrEqual(1.08);
      expect(Math.abs(v.rot)).toBeLessThanOrEqual(4);
    }
    const ks = new Set(Array.from({ length: 6 }, (_, i) => variation("tofu", i).k));
    expect(ks.size).toBeGreaterThan(1);
  });
});
