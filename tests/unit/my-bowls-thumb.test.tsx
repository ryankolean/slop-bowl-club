// T39: the My bowls row thumbnail draws the bowl's structure in a few nodes (W11).
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BowlThumb } from "../../src/components/MyBowls/BowlThumb.tsx";
import type { Bowl } from "../../src/contracts/domain.ts";
import { INGREDIENTS } from "../../src/data/index.ts";

afterEach(() => {
  cleanup();
});

const first = (step: "base" | "protein" | "veg") =>
  INGREDIENTS.find((i) => i.step === step && !i.retired)?.id ?? "";

describe("bowl thumbnail", () => {
  it("draws a lone topping as a ring so the base still shows in the middle", () => {
    const bowl: Bowl = {
      base: [{ id: first("base"), portion: "regular" }],
      protein: [{ id: first("protein"), portion: "regular" }],
      veg: [],
      sauces: [],
    };
    const { container } = render(<BowlThumb bowl={bowl} sauces={[]} />);
    const ring = container.querySelector("path[fill-rule='evenodd']");
    expect(ring).toBeTruthy();
    expect(ring?.getAttribute("d")?.match(/M/g)).toHaveLength(2);
    // Floor, rim and one ring.
    expect(container.querySelectorAll("circle, path")).toHaveLength(3);
  });

  it("draws one wedge per topping and a stroke per sauce", () => {
    const veg = INGREDIENTS.filter((i) => i.step === "veg" && !i.retired).slice(0, 3);
    const bowl: Bowl = {
      base: [{ id: first("base"), portion: "regular" }],
      protein: [{ id: first("protein"), portion: "regular" }],
      veg: veg.map((v) => ({ id: v.id, portion: "regular" })),
      sauces: [],
    };
    const sauce = { name: "x", presetId: null, color: "#aa3300", style: "drizzle" as const };
    const { container } = render(<BowlThumb bowl={bowl} sauces={[sauce]} />);
    expect(container.querySelectorAll("path[fill-rule='evenodd']")).toHaveLength(4);
    expect(container.querySelectorAll("path[stroke='#aa3300']")).toHaveLength(1);
  });

  it("is an empty rim for a bowl that can't be rebuilt", () => {
    const { container } = render(<BowlThumb bowl={null} sauces={[]} />);
    expect(container.querySelectorAll("circle, path")).toHaveLength(1);
  });
});
