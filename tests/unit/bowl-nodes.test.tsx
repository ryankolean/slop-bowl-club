// T24 node budget (spec, Animation choreography > Node budget; T19 spike, adjustment 2). The worst
// case is 2 bases, 6 wedges at Extra with 10 pieces each, and 2 sauces. Placeholders have no pieces
// atlas, so this test gives every item a fake 6-frame atlas. Pieces are `<use>` elements pointing at
// one `<symbol>` per frame in `<defs>`, so the budget counts rendered nodes: everything outside
// `<defs>`, the `<svg>` included. The total, `<defs>` included, is reported beside it.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { Bowl as BowlStage } from "../../src/components/Bowl/index.ts";
import { pieceCount } from "../../src/art/placement.ts";
import { liveBowl } from "../../src/lib/live.ts";

vi.mock("../../src/art/placement.ts", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../src/art/placement.ts")>();
  const frames: [number, number, number, number][] = [
    [0, 0, 320, 320],
    [320, 0, 320, 320],
    [640, 0, 320, 320],
    [0, 320, 320, 320],
    [320, 320, 320, 320],
    [640, 320, 320, 240],
  ];
  return {
    ...real,
    getArt: (id: string) => {
      const art = real.getArt(id);
      return { ...art, pieces: { atlas: { src: art.hero.src, w: 960, h: 640 }, frames } };
    },
  };
});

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

describe("node budget", () => {
  it("renders at most 150 nodes outside <defs> at the worst case", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => {
      root?.render(
        <BowlStage
          bowl={WORST}
          live={liveBowl(WORST)}
          zone="picked"
          rejection={null}
          highlight={null}
          filteredIds={[]}
          onWedge={() => undefined}
        />,
      );
    });
    const svg = document.querySelector<SVGSVGElement>('[data-testid="bowl-svg"]');
    if (!svg) throw new Error("no bowl");

    // Every wedge is at the C6 maximum of 10 pieces.
    for (let n = 0; n < 6; n++) {
      expect(svg.querySelectorAll(`[data-layer="wedge-${String(n)}"] use`)).toHaveLength(10);
    }
    expect(pieceCount("grain", "extra")).toBe(8);

    const nodes = count(svg);
    const images = svg.querySelectorAll("image").length;
    const uses = svg.querySelectorAll("use").length;
    console.info(
      `bowl nodes at the worst case: ${String(nodes.rendered)} rendered, ${String(nodes.defs)} in <defs>, ${String(nodes.total)} total; ${String(images)} <image>, ${String(uses)} <use>`,
    );
    expect(nodes.rendered).toBeLessThanOrEqual(150);
    delete document.documentElement.dataset["reducedMotion"];
  });
});
