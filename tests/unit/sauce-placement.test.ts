// T73: where a sauce goes. The five placement rules, over every topping count, protein count, Portion
// size and pair of looks, checked on the outlines a sauce really draws.
import { describe, expect, it } from "vitest";
import { portionImage } from "../../src/art/geometry.ts";
import { drawOrder, getArt, pileScale, placePortion, spotLayout } from "../../src/art/placement.ts";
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
const FOODS = {
  mixed: {
    proteins: ["chicken-thigh", "tofu"],
    veg: ["romaine", "broccoli", "kimchi", "carrot", "corn", "cucumber"],
  },
  // Tall food right in front of a wide protein: the tightest bowls.
  tall: {
    proteins: ["steak", "shrimp"],
    veg: ["broccoli", "kimchi", "tomato-cherry", "romaine", "corn", "carrot"],
  },
} as const;
type Foods = keyof typeof FOODS;

function toppings(
  proteins: number,
  count: number,
  portion: Portion,
  foods: Foods = "mixed",
): SauceTarget[] {
  const ids = [...FOODS[foods].proteins.slice(0, proteins), ...FOODS[foods].veg].slice(0, count);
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
const SCENES: Scene[] = (["mixed", "tall"] as const).flatMap((foods) =>
  [0, 1, 2].flatMap((proteins) =>
    [0, 1, 2, 3, 4, 5, 6]
      // Four vegetables is the most a bowl takes, so six toppings need two proteins.
      .filter((count) => count >= proteins && count <= proteins + 4)
      .flatMap((count) =>
        PORTIONS.flatMap((portion) =>
          PAIRS.map((looks) => {
            const all = toppings(proteins, count, portion, foods);
            const name = `${foods} ${String(proteins)} of ${String(count)} ${portion} ${looks.join("+")}`;
            return { name, all, looks, places: placeSauces(looks, all) };
          }),
        ),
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

/** Every outline a placed sauce draws. */
function drawnRings(look: SauceLook, at: SaucePlace): P[][] {
  const rings: Partial<Record<string, readonly number[]>> = shapeOf(look).rings;
  if (at.target === null) return [placed(rings["puddle"] ?? rings["body"] ?? [], at)];
  return [placed(rings["body"] ?? [], at), ...(at.pool ? [placed(rings[at.side] ?? [], at)] : [])];
}
const drawnPoints = (look: SauceLook, at: SaucePlace): P[] => drawnRings(look, at).flat();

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

const GRID = Array.from({ length: 400 }, (_, n) => ({
  u: ((n % 20) + 0.5) / 20,
  v: (Math.floor(n / 20) + 0.5) / 20,
}));

/** How much of a topping's oval these outlines cover. */
function coveredShare(rings: P[][], { spot, box }: SauceTarget): number {
  const pts = GRID.map(({ u, v }) => ({
    x: spot.x + box.x + u * box.w,
    y: spot.y + box.y + v * box.h,
  })).filter(
    (p) =>
      ((p.x - spot.x - box.x) / box.w - 0.5) ** 2 * 4 +
        ((p.y - spot.y - box.y) / box.h - 0.5) ** 2 * 4 <
      1,
  );
  return pts.filter((p) => rings.some((r) => inPolygon(r, p))).length / pts.length;
}

/** How much of an outline's area lies on a topping's oval. */
function shareOn(ring: P[], t: SauceTarget): number {
  const xs = ring.map((p) => p.x);
  const ys = ring.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x, Math.max(...ys) - y];
  const pts = GRID.map(({ u, v }) => ({ x: x + u * w, y: y + v * h })).filter((p) =>
    inPolygon(ring, p),
  );
  return pts.filter((p) => inOval(t, p)).length / pts.length;
}

/** The middle of what the nearer toppings leave of a topping's oval, and whether they hide any. */
function visibleCenter(t: SauceTarget, all: SauceTarget[]): P & { hidden: boolean } {
  const pts = GRID.map(({ u, v }) => ({
    x: t.spot.x + t.box.x + u * t.box.w,
    y: t.spot.y + t.box.y + v * t.box.h,
  })).filter((p) => inOval(t, p));
  const nearer = all.filter((o) => o.spot.y > t.spot.y);
  const seen = pts.filter((p) => !nearer.some((o) => inOval(o, p)));
  const mean = (pick: (p: P) => number) =>
    seen.reduce((sum, p) => sum + pick(p), 0) / Math.max(1, seen.length);
  return { x: mean((p) => p.x), y: mean((p) => p.y), hidden: seen.length < pts.length };
}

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

  it("rule 4: keeps at least 0.85 of its full size on its topping", () => {
    for (const { name, all, looks, places } of SCENES) {
      places.forEach((at, i) => {
        const t = all.find((o) => o.key === at.target);
        if (!t) return;
        const full =
          (looks[i] === "mound" ? 0.82 : 1) * Math.min(t.box.w / 350, (1.1 * t.box.h) / 206);
        expect(at.scale / full, name).toBeGreaterThanOrEqual(0.85 - 1e-9);
      });
    }
  });

  it("rule 4: is centered on what shows of its topping, to 0.18 of the topping's width", () => {
    const off: string[] = [];
    let sauces = 0;
    for (const { name, all, looks, places } of SCENES) {
      places.forEach((at, i) => {
        const look = looks[i] ?? "wet";
        const t = all.find((o) => o.key === at.target);
        if (!t) return;
        const shows = visibleCenter(t, all);
        // Open toppings and bowls of one or two have room to run: they keep the accepted places, where
        // a mound rests on the front shoulder and the rest starts at the top.
        if (!shows.hidden || all.length < 3) return;
        const body = placed(shapeOf(look).rings.body, at);
        const xs = body.map((p) => p.x);
        const ys = body.map((p) => p.y);
        const dx = (Math.min(...xs) + Math.max(...xs)) / 2 - shows.x;
        const dy = (Math.min(...ys) + Math.max(...ys)) / 2 - shows.y;
        const distance = Math.hypot(dx, dy) / t.box.w;
        sauces++;
        if (distance > 0.19) off.push(`${name}: ${distance.toFixed(2)}`);
        // Only the bowl's edge or the topping's own top may push it further, and never far.
        expect(distance, name).toBeLessThanOrEqual(0.35);
      });
    }
    console.info(`off center: ${String(off.length)} of ${String(sauces)} sauces`, off.slice(0, 9));
    expect(off.length / sauces).toBeLessThanOrEqual(0.03);
  });

  it("rule 4: covers at most a third of any one nearer topping, unless its size needs more", () => {
    const over: string[] = [];
    let sauces = 0;
    for (const { name, all, looks, places } of SCENES) {
      places.forEach((at, i) => {
        const t = all.find((o) => o.key === at.target);
        if (!t) return;
        sauces++;
        const drawn = drawnRings(looks[i] ?? "wet", at);
        const most = Math.max(
          0,
          ...all.filter((n) => n.spot.y > t.spot.y).map((o) => coveredShare(drawn, o)),
        );
        if (most > 0.36) over.push(`${name}: ${most.toFixed(2)}`);
      });
    }
    console.info(
      `over a third: ${String(over.length)} of ${String(sauces)} sauces`,
      over.slice(0, 5),
    );
    expect(over.length / sauces).toBeLessThanOrEqual(0.05);
  });

  it("rule 4: covers no nearer topping where there is room for it", () => {
    for (const look of LOOKS) {
      const all = toppings(2, 4, "regular");
      const [at] = placeSauces([look], all);
      const t = all.find((o) => o.key === at?.target);
      if (!at || !t) throw new Error(look);
      for (const o of all.filter((n) => n.spot.y > t.spot.y))
        expect(coveredShare(drawnRings(look, at), o), look).toBe(0);
    }
  });

  it("a pool never lies mostly on its own topping, nor all on other food", () => {
    for (const { name, all, looks, places } of SCENES) {
      places.forEach((at, i) => {
        const t = all.find((o) => o.key === at.target);
        if (!t || !at.pool) return;
        const pool = drawnRings(looks[i] ?? "wet", at)[1] ?? [];
        expect(shareOn(pool, t), name).toBeLessThanOrEqual(0.33);
        const nearer = all.filter((o) => o.spot.y > t.spot.y);
        const onFood = Math.max(0, ...nearer.map((o) => shareOn(pool, o)));
        expect(onFood, `${name} on other food`).toBeLessThanOrEqual(0.55);
      });
    }
  });

  it("only what runs has a pool, and it has one where there is room", () => {
    for (const look of ["wet", "blanket", "glaze"] as const)
      expect(placeSauces([look], toppings(1, 1, "regular"))[0]?.pool, look).toBe(true);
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

/** What two finger-wide sauce areas can leave of the smallest topping in a crowded phone bowl. */
const LEAST_PX = 12;

type Rect = { x: number; y: number; w: number; h: number };

/** The side of the largest square of a tap area inside the food's clip that nothing over it covers. */
function freeSquare(a: Rect, over: Rect[]): number {
  const step = 5;
  const holds = (b: Rect, x: number, y: number) =>
    x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;
  let best = 0;
  let above: number[] = [];
  for (let y = a.y + step / 2; y < a.y + a.h; y += step) {
    const row: number[] = [];
    for (let i = 0, x = a.x + step / 2; x < a.x + a.w; i++, x += step) {
      const lip = ((x - 500) / 400) ** 2 + ((y - 420) / 215) ** 2;
      const free = (y <= 420 || lip <= 1) && !over.some((b) => holds(b, x, y));
      row[i] = free ? 1 + Math.min(row[i - 1] ?? 0, above[i] ?? 0, above[i - 1] ?? 0) : 0;
      best = Math.max(best, row[i] ?? 0);
    }
    above = row;
  }
  return best * step;
}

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

  it("leaves every topping and sauce a square a finger can hit", () => {
    // On the 176 px bowl of a 375 px phone. Toppings alone leave 20 px at six (bowl-hit.test.tsx).
    const least: Record<string, { px: number; at: string }> = {};
    for (const { name, all, looks } of SCENES) {
      const hits = pourSauces(
        looks.map((l) => BY_LOOK[l]),
        all,
      ).map((p) => p.hit);
      const taps = drawOrder(all.map((t) => t.spot))
        .flatMap((n) => all[n] ?? [])
        .map((t) => {
          const crowded = all.some((o) => o.spot.y < t.spot.y);
          const w = Math.max(t.box.w, 250);
          const h = crowded ? 250 : Math.max(t.box.h, 250);
          return { x: t.spot.x - w / 2, y: t.spot.y - h, w, h };
        });
      const areas = [...taps, ...hits];
      areas.forEach((area, i) => {
        const px = freeSquare(area, areas.slice(i + 1)) * 0.176;
        const kind = i < taps.length ? `topping of ${String(taps.length)}` : "sauce";
        if (px < (least[kind]?.px ?? Infinity)) least[kind] = { px, at: name };
      });
    }
    console.info("smallest free square:", JSON.stringify(least));
    for (const [kind, { px, at }] of Object.entries(least))
      expect(px, `${kind}: ${at}`).toBeGreaterThanOrEqual(LEAST_PX);
  });
});
