// T73: where a sauce goes. The five placement rules, over every topping count, protein count, Portion
// size and pair of looks, checked on the outlines a sauce really draws.
import { describe, expect, it } from "vitest";
import { portionImage } from "../../src/art/geometry.ts";
import { getArt, pileScale, placePortion, spotLayout } from "../../src/art/placement.ts";
import {
  placeSauces,
  pourSauces,
  type SaucePlace,
  type SauceTarget,
} from "../../src/art/saucePlacement.ts";
import { SAUCE_SHAPES } from "../../src/art/sauceShapes.ts";
import type { Portion } from "../../src/contracts/domain.ts";
import type { SauceLook } from "../../src/lib/sauceLook.ts";

const LOOKS: SauceLook[] = ["zigzag", "mound", "blanket", "glaze", "wet"];
const PORTIONS: Portion[] = ["light", "regular", "extra"];
const PAIRS = LOOKS.flatMap((a) => LOOKS.map((b) => [a, b] as const));
// Flat, tall and wide foods, so the shapes meet every kind of topping.
const PROTEINS = ["chicken-thigh", "tofu"];
const VEG = ["romaine", "broccoli", "kimchi", "carrot", "corn", "cucumber"];

function toppings(proteins: number, count: number, portion: Portion): SauceTarget[] {
  const ids = [...PROTEINS.slice(0, proteins), ...VEG].slice(0, count);
  const layout = spotLayout(count);
  return ids.flatMap((id, i) => {
    const at = layout[i];
    if (!at) return [];
    const spot = placePortion({ itemId: id, spot: at });
    const { box } = portionImage(getArt(id), spot.size * pileScale(portion));
    return [{ key: id, protein: i < proteins, spot, box }];
  });
}

type Scene = {
  name: string;
  all: SauceTarget[];
  looks: readonly SauceLook[];
  places: SaucePlace[];
};
const SCENES: Scene[] = [0, 1, 2].flatMap((proteins) =>
  [0, 1, 2, 3, 4, 5, 6]
    .filter((count) => count >= proteins)
    .flatMap((count) =>
      PORTIONS.flatMap((portion) =>
        PAIRS.map((looks) => {
          const all = toppings(proteins, count, portion);
          const name = `${String(proteins)} of ${String(count)} ${portion} ${looks.join("+")}`;
          return { name, all, looks, places: placeSauces(looks, all) };
        }),
      ),
    ),
);

const shapeOf = (look: SauceLook) =>
  SAUCE_SHAPES[look === "blanket" || look === "glaze" ? "draped" : look];

type P = { x: number; y: number };
const placed = (ring: readonly number[], at: SaucePlace): P[] =>
  Array.from({ length: ring.length / 2 }, (_, i) => ({
    x: at.x + (ring[2 * i] ?? 0) * at.scale,
    y: at.y + (ring[2 * i + 1] ?? 0) * at.scale,
  }));

/** Every outline point a placed sauce draws. */
function drawnPoints(look: SauceLook, at: SaucePlace): P[] {
  const rings: Partial<Record<string, readonly number[]>> = shapeOf(look).rings;
  if (at.target === null) return placed(rings["puddle"] ?? rings["body"] ?? [], at);
  return [...placed(rings["body"] ?? [], at), ...(at.pool ? placed(rings[at.side] ?? [], at) : [])];
}

const inOval = (t: SauceTarget, p: P) =>
  ((p.x - t.spot.x - t.box.x - t.box.w / 2) / (t.box.w / 2)) ** 2 +
    ((p.y - t.spot.y - t.box.y - t.box.h / 2) / (t.box.h / 2)) ** 2 <
  1;

const inPolygon = (ring: P[], p: P) =>
  ring.reduce((inside, a, i) => {
    const b = ring[(i + ring.length - 1) % ring.length] ?? a;
    const crosses = a.y > p.y !== b.y > p.y;
    return crosses && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !inside : inside;
  }, false);

/** Front-most first, the way the bowl stacks them. */
const byFront = (all: SauceTarget[]) => [...all].sort((a, b) => b.spot.y - a.spot.y);

describe("which topping", () => {
  it("rule 1: the front protein first, then the next, then the front-most topping left", () => {
    for (const { name, all, places } of SCENES.filter((s) => s.all.length > 1)) {
      const front = byFront(all);
      const want = [...front.filter((t) => t.protein), ...front.filter((t) => !t.protein)];
      const ys = places.map((p) => all.find((t) => t.key === p.target)?.spot.y);
      expect(ys, name).toEqual(want.slice(0, 2).map((t) => t.spot.y));
      expect(new Set(places.map((p) => p.target)).size, name).toBe(2);
    }
  });

  it("rule 1: with one topping, sauce 2 lies on the rice beside its foot", () => {
    for (const { name, all, looks, places } of SCENES.filter((s) => s.all.length === 1)) {
      const [first, second] = places;
      const [t] = all;
      if (!first || !second || !t) throw new Error(name);
      expect(first.target, name).toBe(t.key);
      expect(second.target, name).toBeNull();
      expect(
        drawnPoints(looks[1] ?? "wet", second).some((p) => inOval(t, p)),
        name,
      ).toBe(false);
    }
  });

  it("rule 2: without toppings it lies on the base, centered, and two lie side by side", () => {
    for (const look of LOOKS) {
      const [one] = placeSauces([look], []);
      if (!one) throw new Error(look);
      expect(one.target).toBeNull();
      const xs = drawnPoints(look, one).map((p) => p.x);
      expect(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - 500), look).toBeLessThan(20);
    }
    for (const looks of PAIRS) {
      const [a, b] = placeSauces(looks, []);
      if (!a || !b) throw new Error(looks.join());
      const left = Math.max(...drawnPoints(looks[0], a).map((p) => p.x));
      const right = Math.min(...drawnPoints(looks[1], b).map((p) => p.x));
      expect(left, looks.join()).toBeLessThan(right);
    }
  });
});

describe("where on it", () => {
  it("rule 3: stays inside the canvas and in front of nothing the bowl's lip hides", () => {
    for (const { name, looks, places } of SCENES) {
      places.forEach((at, i) => {
        const out = drawnPoints(looks[i] ?? "wet", at).filter(
          (p) =>
            p.x < 0 ||
            p.x > 1000 ||
            p.y < 0 ||
            (p.y > 420 && ((p.x - 500) / 400) ** 2 + ((p.y - 420) / 215) ** 2 > 1),
        );
        expect(out, name).toEqual([]);
      });
    }
  });

  it("rule 3: grows with the topping", () => {
    for (const look of LOOKS) {
      const scale = (p: Portion) => placeSauces([look], toppings(1, 1, p))[0]?.scale ?? 0;
      expect(scale("light"), look).toBeLessThan(scale("regular"));
      expect(scale("regular"), look).toBeLessThanOrEqual(scale("extra"));
    }
  });

  it("rule 4: never paints over another topping standing nearer the front", () => {
    for (const { name, all, looks, places } of SCENES) {
      places.forEach((at, i) => {
        const target = all.find((t) => t.key === at.target);
        if (!target) return;
        const nearer = all.filter((t) => t.spot.y > target.spot.y);
        const over = drawnPoints(looks[i] ?? "wet", at).filter((p) =>
          nearer.some((t) => inOval(t, p)),
        );
        expect(over, name).toEqual([]);
      });
    }
  });

  it("pools only on open food in front of the target", () => {
    const alone = placeSauces(["blanket"], toppings(1, 1, "regular"))[0];
    expect(alone?.pool).toBe(true);
    // Crowded from the front on every side: the drips end on the topping.
    const back = toppings(1, 4, "extra");
    expect(placeSauces(["wet"], back)[0]?.pool).toBe(false);
    for (const { name, looks, places } of SCENES) {
      places.forEach((at, i) => {
        if (looks[i] === "zigzag" || looks[i] === "mound") expect(at.pool, name).toBe(false);
      });
    }
  });

  it("rule 5: a mound hides at most half of its topping", () => {
    for (const { name, all, looks, places } of SCENES) {
      places.forEach((at, i) => {
        const target = all.find((t) => t.key === at.target);
        if (looks[i] !== "mound" || !target) return;
        const ring = placed(SAUCE_SHAPES.mound.rings.body, at);
        const { spot, box } = target;
        const grid = Array.from({ length: 400 }, (_, n) => ({
          x: spot.x + box.x + (((n % 20) + 0.5) / 20) * box.w,
          y: spot.y + box.y + ((Math.floor(n / 20) + 0.5) / 20) * box.h,
        })).filter((p) => inOval(target, p));
        const hidden = grid.filter((p) => inPolygon(ring, p)).length / grid.length;
        expect(hidden, name).toBeLessThanOrEqual(0.5);
      });
    }
  });
});

describe("the tap area", () => {
  const BY_LOOK: Record<SauceLook, string[]> = {
    zigzag: ["s-ketchup"],
    mound: ["s-yogurt"],
    blanket: ["s-tahini"],
    glaze: ["s-honey-base"],
    wet: ["s-soy"],
  };

  it("is a finger wide, inside the food's clip, and on the sauce", () => {
    for (const { name, all, looks } of SCENES) {
      const pours = pourSauces(
        looks.map((l) => BY_LOOK[l]),
        all,
      );
      expect(pours.map((p) => p.look)).toEqual(looks);
      for (const { look, place, hit } of pours) {
        // 250 units are 44 px on the 176 px bowl of a 375 px phone.
        expect(Math.min(hit.w, hit.h), name).toBeGreaterThanOrEqual(250);
        for (const x of [hit.x, hit.x + hit.w]) {
          const y = hit.y + hit.h;
          expect(x >= 0 && x <= 1000 && hit.y >= 0, name).toBe(true);
          const lip = ((x - 500) / 400) ** 2 + ((y - 420) / 215) ** 2;
          expect(y <= 420 || lip <= 1, name).toBe(true);
        }
        const on = drawnPoints(look, place).filter(
          (p) => p.x > hit.x && p.x < hit.x + hit.w && p.y > hit.y && p.y < hit.y + hit.h,
        );
        expect(on.length, name).toBeGreaterThan(0);
      }
    }
  });

  it("leaves every topping a corner of its own tap area", () => {
    for (const { name, all, looks } of SCENES) {
      const hits = pourSauces(
        looks.map((l) => BY_LOOK[l]),
        all,
      ).map((p) => p.hit);
      const boxes = all.map((t) => {
        const crowded = all.some((o) => o.spot.y < t.spot.y);
        const w = Math.max(t.box.w, 250);
        const h = crowded ? 250 : Math.max(t.box.h, 250);
        return { t, x: t.spot.x - w / 2, y: t.spot.y - h, w, h };
      });
      for (const b of boxes) {
        const over = [...boxes.filter((o) => o.t.spot.y > b.t.spot.y), ...hits];
        const free = Array.from({ length: 900 }, (_, n) => ({
          x: b.x + (((n % 30) + 0.5) / 30) * b.w,
          y: b.y + ((Math.floor(n / 30) + 0.5) / 30) * b.h,
        })).filter(
          (p) => !over.some((o) => p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h),
        );
        expect(free.length / 900, `${name} ${b.t.key}`).toBeGreaterThan(0.04);
      }
    }
  });
});
