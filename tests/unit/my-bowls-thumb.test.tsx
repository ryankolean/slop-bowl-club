// T39: the My bowls row thumbnail draws the bowl's structure in a few nodes (W11).
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RING } from "../../src/art/types.ts";
import { BowlThumb } from "../../src/components/MyBowls/BowlThumb.tsx";
import type { Bowl } from "../../src/contracts/domain.ts";
import { INGREDIENTS } from "../../src/data/index.ts";

afterEach(() => {
  cleanup();
});

const first = (step: "base" | "protein" | "veg") =>
  INGREDIENTS.find((i) => i.step === step && !i.retired)?.id ?? "";

describe("bowl thumbnail", () => {
  it("draws a lone topping as one mound resting at the center, so the base still shows", () => {
    const bowl: Bowl = {
      base: [{ id: first("base"), portion: "regular" }],
      protein: [{ id: first("protein"), portion: "regular" }],
      veg: [],
      sauces: [],
    };
    const { container } = render(<BowlThumb bowl={bowl} sauces={[]} />);
    // Rim, food surface and one portion.
    expect(container.querySelectorAll("ellipse, path")).toHaveLength(3);
    const mound = container.querySelectorAll("ellipse")[1];
    expect(Number(mound?.getAttribute("cx"))).toBe(500);
    expect(Number(mound?.getAttribute("cy")) + Number(mound?.getAttribute("ry"))).toBe(RING.cy);
    expect(Number(mound?.getAttribute("rx"))).toBeLessThan(300);
  });

  it("draws one mound per topping and a stroke per sauce", () => {
    const veg = INGREDIENTS.filter((i) => i.step === "veg" && !i.retired).slice(0, 3);
    const bowl: Bowl = {
      base: [{ id: first("base"), portion: "regular" }],
      protein: [{ id: first("protein"), portion: "regular" }],
      veg: veg.map((v) => ({ id: v.id, portion: "regular" })),
      sauces: [],
    };
    const sauce = { name: "x", presetId: null, color: "#aa3300", style: "drizzle" as const };
    const { container } = render(<BowlThumb bowl={bowl} sauces={[sauce]} />);
    // The rim and four portions; the food surface is a path.
    expect(container.querySelectorAll("ellipse")).toHaveLength(5);
    expect(container.querySelectorAll("path[stroke='#aa3300']")).toHaveLength(1);
  });

  it("is an empty rim for a bowl that can't be rebuilt", () => {
    const { container } = render(<BowlThumb bowl={null} sauces={[]} />);
    expect(container.querySelectorAll("ellipse, path")).toHaveLength(1);
  });
});
