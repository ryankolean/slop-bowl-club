// Node budget (spec, Animation choreography > Node budget; T56). The worst case is 2 bases, 6
// toppings at Extra and 2 sauces. Its `<image>` nodes are the bowl, the bases, and per topping the
// portion and the strip of base in front of it (two on the seam), and the budget counts rendered nodes,
// everything outside `<defs>`, the `<svg>` included. The total, `<defs>` included, is reported.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { Bowl as BowlStage } from "../../src/components/Bowl/index.ts";
import { liveBowl } from "../../src/lib/live.ts";

const WORST: Bowl = {
  base: [
    { id: "rice-jasmine", portion: "extra" },
    { id: "quinoa", portion: "extra" },
  ],
  protein: [
    { id: "chicken-thigh", portion: "extra" },
    { id: "tofu", portion: "extra" },
  ],
  veg: [
    { id: "carrot", portion: "extra" },
    { id: "cabbage-red", portion: "extra" },
    { id: "romaine", portion: "extra" },
    { id: "kimchi", portion: "extra" },
  ],
  sauces: [
    ["s-kewpie", "s-sriracha", "s-lime"],
    ["s-soy", "s-ginger", "s-honey"],
  ],
};

let root: Root | null = null;

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  document.body.replaceChildren();
});

function count(svg: SVGSVGElement) {
  const all = [...svg.querySelectorAll("*")];
  const inDefs = all.filter((el) => el.tagName === "defs" || el.closest("defs") !== null);
  return { total: all.length + 1, rendered: all.length + 1 - inDefs.length, defs: inDefs.length };
}

/** One sauce of each look. */
const LOOKS = {
  zigzag: ["s-ketchup"],
  mound: ["s-yogurt"],
  blanket: ["s-tahini"],
  glaze: ["s-honey-base"],
  wet: ["s-soy"],
};

function draw(bowl: Bowl): SVGSVGElement {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root?.render(
      <BowlStage
        bowl={bowl}
        live={liveBowl(bowl)}
        zone="picked"
        rejection={null}
        highlight={null}
        filteredIds={[]}
        onWedge={() => undefined}
      />,
    );
  });
  const svg = host.querySelector<SVGSVGElement>('[data-testid="bowl-svg"]');
  if (!svg) throw new Error("no bowl");
  return svg;
}

describe("node budget", () => {
  it("renders at most 150 nodes outside <defs> at the worst case", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    const svg = draw(WORST);

    // Two images per topping (portion and front strip), one per base, plus the bowl. A strip that
    // reaches the seam shows both bases, so it has one more: at Extra, all but the two spots at the sides.
    const perTopping = Array.from(
      { length: 6 },
      (_, n) => svg.querySelectorAll(`[data-layer="wedge-${String(n)}"] image`).length,
    );
    expect(perTopping.sort()).toEqual([2, 2, 3, 3, 3, 3]);
    expect(svg.querySelectorAll('[data-part="front"]')).toHaveLength(6);
    expect(svg.querySelectorAll("use")).toHaveLength(0);
    expect(svg.querySelectorAll("image")).toHaveLength(19);

    const nodes = count(svg);
    const images = svg.querySelectorAll("image").length;
    console.info(
      `bowl nodes at the worst case: ${String(nodes.rendered)} rendered, ${String(nodes.defs)} in <defs>, ${String(nodes.total)} total; ${String(images)} <image>`,
    );
    expect(nodes.rendered).toBeLessThanOrEqual(150);
    delete document.documentElement.dataset["reducedMotion"];
  });

  it("holds with every pair of looks, at every Portion size", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    const seen: string[] = [];
    for (const [a, first] of Object.entries(LOOKS)) {
      for (const [b, second] of Object.entries(LOOKS)) {
        const nodes = (["light", "regular", "extra"] as const).map((portion) => {
          const at = (picks: Bowl["veg"]) => picks.map((p) => ({ ...p, portion }));
          const { base, protein, veg } = WORST;
          const bowl = { base: at(base), protein: at(protein), veg: at(veg) };
          const { rendered } = count(draw({ ...bowl, sauces: [first, second] }));
          act(() => {
            root?.unmount();
          });
          root = null;
          document.body.replaceChildren();
          return rendered;
        });
        seen.push(`${a}+${b} ${nodes.join("/")}`);
        expect(Math.max(...nodes), `${a}+${b}`).toBeLessThanOrEqual(150);
      }
    }
    console.info(`rendered nodes by pair of looks: ${seen.join(", ")}`);
    delete document.documentElement.dataset["reducedMotion"];
  });
});
