// T63: tapping the deep bowl. Portions overlap, so a hit area gives way to the topping resting behind
// it, and never gets smaller than a finger. Read from the drawn bowl, at the smallest phone sizes.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sauceTarget } from "../../src/art/saucePlacement.ts";
import { tapBoxes } from "../../src/art/sauceHit.ts";
import { drawOrder } from "../../src/art/placement.ts";
import { BOWL } from "../../src/art/types.ts";
import { spotItems } from "../../src/components/Bowl/items.ts";
import { Bowl as BowlStage } from "../../src/components/Bowl/index.ts";
import type { Bowl, Portion } from "../../src/contracts/domain.ts";
import { liveBowl } from "../../src/lib/live.ts";

/** The drawn bowl's width on a 375 by 812 phone: the open zone, and the smaller picked zone. */
const ZONES = { open: 240, picked: 176 } as const;
const COUNTS = [1, 2, 3, 4, 5, 6] as const;

type Hit = { layer: string; x: number; y: number; w: number; h: number; r: number };

let root: Root | null = null;

beforeEach(() => {
  document.documentElement.dataset["reducedMotion"] = "true";
});

function unmount() {
  act(() => {
    root?.unmount();
  });
  root = null;
  document.body.replaceChildren();
}

afterEach(() => {
  unmount();
  delete document.documentElement.dataset["reducedMotion"];
});

// Tall art stands in the places that cover others; the flattest rests behind it.
const PROTEIN = ["salmon", "lentils"];
const VEG = ["romaine", "cabbage-red", "pico", "broccoli"];
// And a plain mix.
const MIXED = {
  protein: ["beef-ground", "eggs"],
  veg: ["kimchi", "carrot", "cucumber", "broccoli"],
};

function bowlOf(n: number, portion: Portion, mixed = false): Bowl {
  const from = mixed ? MIXED : { protein: PROTEIN, veg: VEG };
  const pick = (id: string) => ({ id, portion });
  return {
    base: [pick("rice-jasmine")],
    protein: from.protein.slice(0, n).map(pick),
    veg: from.veg.slice(0, Math.max(0, n - 2)).map(pick),
    sauces: [],
  };
}

/** The topping hit areas in bowl units, back to front. */
function hits(bowl: Bowl): Hit[] {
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
  const out = [...document.querySelectorAll('[data-layer^="wedge-"]')].map((g) => {
    const at = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(
      g.querySelector('[data-part="spot"]')?.getAttribute("transform") ?? "",
    );
    const rect = g.querySelector('[data-part="tap"]');
    const num = (name: string) => Number(rect?.getAttribute(name) ?? NaN);
    return {
      layer: g.getAttribute("data-layer") ?? "",
      x: Number(at?.[1]) + num("x"),
      y: Number(at?.[2]) + num("y"),
      w: num("width"),
      h: num("height"),
      r: num("rx"),
    };
  });
  unmount();
  return out;
}

function inside(b: Hit, x: number, y: number): boolean {
  if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) return false;
  const dx = Math.max(b.x + b.r - x, x - (b.x + b.w - b.r), 0);
  const dy = Math.max(b.y + b.r - y, y - (b.y + b.h - b.r), 0);
  return dx * dx + dy * dy <= b.r * b.r;
}

/** The food clip: open above the rim's widest line, the inner rim's ellipse below it. */
const onFood = (x: number, y: number) =>
  y <= BOWL.rim.cy ||
  ((x - BOWL.cx) / BOWL.rim.rx) ** 2 + ((y - BOWL.rim.cy) / BOWL.rim.ry) ** 2 <= 1;

/** The side of the largest square of each hit area that no topping in front covers, in bowl units. */
function freeSquares(areas: Hit[]): number[] {
  const step = 4;
  const cells = BOWL.size / step;
  return areas.map((a, k) => {
    let best = 0;
    let above = new Array<number>(cells + 1).fill(0);
    for (let j = 0; j < cells; j++) {
      const row = new Array<number>(cells + 1).fill(0);
      for (let i = 0; i < cells; i++) {
        const x = (i + 0.5) * step;
        const y = (j + 0.5) * step;
        if (!inside(a, x, y) || !onFood(x, y)) continue;
        if (areas.slice(k + 1).some((f) => inside(f, x, y))) continue;
        const side = 1 + Math.min(row[i] ?? 0, above[i] ?? 0, above[i + 1] ?? 0);
        row[i + 1] = side;
        best = Math.max(best, side);
      }
      above = row;
    }
    return best * step;
  });
}

describe("topping hit areas", () => {
  it("each hit area is at least 44 by 44 px at 375 wide", () => {
    for (const [zone, px] of Object.entries(ZONES)) {
      for (const n of COUNTS) {
        for (const portion of ["light", "regular", "extra"] as const) {
          const areas = hits(bowlOf(n, portion));
          expect(areas).toHaveLength(n);
          for (const a of areas) {
            const at = `${zone}, ${String(n)} toppings, ${portion}, ${a.layer}`;
            expect((a.w * px) / BOWL.size, at).toBeGreaterThanOrEqual(44);
            expect((a.h * px) / BOWL.size, at).toBeGreaterThanOrEqual(44);
          }
        }
      }
    }
  });

  it("each keeps a square nothing covers at Regular: 24 px up to 4 toppings, 18 px at 5 and 6", () => {
    const seen: string[] = [];
    for (const n of COUNTS) {
      for (const mixed of [false, true]) {
        const least =
          (Math.min(...freeSquares(hits(bowlOf(n, "regular", mixed)))) * ZONES.picked) / BOWL.size;
        seen.push(`${String(n)}${mixed ? " mixed" : " tall"}: ${least.toFixed(1)}`);
        expect(least, `${String(n)} toppings`).toBeGreaterThanOrEqual(n <= 4 ? 24 : 18);
      }
    }
    console.info(
      `least uncovered square, px on a ${String(ZONES.picked)} px bowl: ${seen.join("; ")}`,
    );
  });

  it("are the boxes a sauce's tap area is slid around, in a crowded and a roomy bowl", () => {
    for (const n of [1, 2, 6]) {
      for (const portion of ["light", "regular", "extra"] as const) {
        const bowl = bowlOf(n, portion);
        const spots = spotItems(bowl).map((i) =>
          sauceTarget({ ...i, protein: i.step === "protein" }),
        );
        const drawn = drawOrder(spots.map((t) => t.spot)).flatMap((k) => spots[k] ?? []);
        const boxes = tapBoxes(drawn);
        const rendered = hits(bowl);
        expect(rendered).toHaveLength(n);
        rendered.forEach((r, i) => {
          for (const side of ["x", "y", "w", "h"] as const) {
            const at = `${String(n)} toppings, ${portion}, ${r.layer} ${side}`;
            expect(Math.abs((boxes[i]?.[side] ?? NaN) - r[side]), at).toBeLessThan(0.02);
          }
        });
      }
    }
  });
});
