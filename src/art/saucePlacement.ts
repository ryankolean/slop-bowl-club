// Where each sauce goes (T73): the one calculation the live bowl, the hero, the painted bowls and the
// export share. A sauce sits on one topping, the protein first. It is poured last, so in a crowded bowl
// it may spill onto nearer food, but as little of it as its size allows.
import type { Portion, Sauce } from "../contracts/domain.ts";
import { sauceLook, type SauceLook } from "../lib/sauceLook.ts";
import { HIT_MIN, ovalOf, portionImage, SURFACE_BOX, type Box } from "./geometry.ts";
import { drawOrder, pileScale } from "./placement.ts";
import {
  type Oval,
  within,
  type At,
  every,
  boundsOf,
  share,
  type Mask,
  maskOf,
  covered,
  lyingOn,
} from "./sauceCover.ts";
import { sauceHits } from "./sauceHit.ts";
import { SAUCE_SHAPES } from "./sauceShapes.ts";
import { BOWL, type ManifestEntry, type Spot } from "./types.ts";

/** A topping a sauce can sit on. `box` is its image in the portion's own frame, at its Portion scale. */
export type SauceTarget = { key: string; protein: boolean; spot: Spot; box: Box };

/**
 * Where a sauce's own frame goes: its origin and scale. `pool` is whether it runs off its topping onto
 * open food, and `side` which way. Without a `target` it lies on the base.
 */
export type SaucePlace = {
  target: string | null;
  x: number;
  y: number;
  scale: number;
  pool: boolean;
  side: "left" | "right";
};

type Side = SaucePlace["side"];
type Rings = Partial<Record<"body" | Side | "puddle", readonly number[]>>;

const SHAPE_OF = {
  zigzag: "zigzag",
  mound: "mound",
  blanket: "draped",
  glaze: "draped",
  wet: "wet",
} as const satisfies Record<SauceLook, keyof typeof SAUCE_SHAPES>;

const ringsOf = (look: SauceLook): Rings => SAUCE_SHAPES[SHAPE_OF[look]].rings;

/** The topping the shapes were drawn around: the width and height one unit of scale stands for. */
const DRAWN = { w: 350, h: 206 } as const;

const LEVEL = [0, -0.06, 0.06, -0.12, 0.12, -0.18, 0.18, 0.24, 0.3];

/**
 * How a look sits on its topping. `size` is its scale against the topping; `top` how far below the
 * topping's top edge it starts, or `foot` how far below the resting line it stands, as shares of the
 * topping's height; `dx` its offset as a share of the width. `climb` is
 * how far up or down it may move, as shares of the height.
 */
const FIT: Record<
  SauceLook,
  { size: number; top?: number; foot?: number; dx: number; climb: readonly number[] }
> = {
  zigzag: { size: 1, top: 0.1, dx: 0, climb: LEVEL },
  // Where food hides the front of its topping, it climbs to what still shows.
  mound: {
    size: 0.82,
    foot: 0.12,
    dx: -0.1,
    climb: [0, -0.1, -0.2, -0.3, -0.4, -0.5, -0.6, -0.7, -0.8, -0.9],
  },
  blanket: { size: 1, top: 0.08, dx: 0, climb: LEVEL },
  glaze: { size: 1, top: 0.08, dx: 0, climb: LEVEL },
  wet: { size: 1, top: 0.2, dx: 0, climb: LEVEL },
};

/** Room kept for the line and the shadow around an outline, in bowl units. */
const MARGIN = 7;
/** It keeps at least 0.62 of its full size, however crowded the bowl. */
const SCALES = [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64];
const NUDGES = [
  0, -0.06, 0.06, -0.12, 0.12, -0.18, 0.18, -0.24, 0.24, -0.3, 0.3, -0.36, 0.36, -0.42, 0.42,
];
/** The most of any one nearer topping it may cover: a third, less what the sampling can miss. */
const MOST_COVERED = 0.3;

const RIM: Oval = { cx: BOWL.cx, ...BOWL.rim };
const FOOD: Oval = ovalOf(SURFACE_BOX);

/** Inside the canvas and in front of nothing the bowl's front lip hides. */
const inBowl = (x: number, y: number): boolean =>
  x > MARGIN && x < BOWL.size - MARGIN && y > MARGIN && (y <= RIM.cy || within(RIM, x, y, -MARGIN));

const ovalAt = (t: SauceTarget): Oval => {
  const o = ovalOf(t.box);
  return { ...o, cx: o.cx + t.spot.x, cy: o.cy + t.spot.y };
};

/** The outlines a placed sauce draws, for keeping the next one off it. */
function outlinesOf(look: SauceLook, p: SaucePlace): (readonly number[])[] {
  const rings = ringsOf(look);
  if (p.target === null) return [rings.puddle ?? rings.body ?? []];
  return [rings.body ?? [], (p.pool && rings[p.side]) || []].filter((r) => r.length > 0);
}

/** Spills closer than one part in fifty of a topping are the same: then the better-looking place wins. */
const STEPS = 50;
/** What a whole topping covered takes off a place's rank: a pool always counts for more. */
const SPILL = 0.1;
/** Half, and what the sampling can miss. */
const HALF = 0.53;

/**
 * On a topping. Of every place that keeps its size and the limits: first the ones with a pool, then
 * the ones that cover the least nearer food, then the largest and most centered.
 */
function onTopping(
  look: SauceLook,
  t: SauceTarget,
  nearer: readonly Oval[],
  poured: readonly Oval[],
): SaucePlace {
  const rings = ringsOf(look);
  const body = rings.body ?? [];
  const fit = FIT[look];
  const { w, h } = t.box;
  const full = fit.size * Math.min(w / DRAWN.w, (1.1 * h) / DRAWN.h);
  const top = Math.min(...body.filter((_, i) => i % 2 === 1));
  const own = ovalAt(t);
  // It piles up on the topping, so it may stand a little higher.
  const ledge = t.spot.y - h * (look === "mound" ? 1.15 : 1.03);
  const fits = (x: number, y: number) => y > ledge && inBowl(x, y);
  const clear = (x: number, y: number) => !nearer.some((o) => within(o, x, y, MARGIN));
  const place = (scale: number, nx: number, ny: number): At => ({
    x: t.spot.x + (fit.dx + nx) * w,
    y:
      t.spot.y +
      ny * h +
      (fit.foot === undefined ? h * ((fit.top ?? 0) - 1) - top * scale : fit.foot * h),
    scale,
  });
  // How much of it lies on the topping when nothing is in the way.
  const natural = share(body, place(full, 0, 0), [own]);
  // How far it sticks out sideways past the topping, as a share of the topping's width.
  const { cx, rx } = boundsOf(body, { x: 0, y: 0, scale: 1 });
  const overhang = (at: At) =>
    Math.max(0, Math.abs(at.x + cx * at.scale - own.cx) + rx * at.scale - own.rx) / w;
  // Its poured end is on the topping: the middle half of its top edge, a little way in. A mound is
  // spooned on from above and may stand past the edge.
  const starts = (at: At) =>
    look === "mound" ||
    [-0.5, 0.5].every((side) =>
      within(own, at.x + (cx + side * rx) * at.scale, at.y + top * at.scale + 0.15 * h, MARGIN),
    );
  const mask = maskOf(body);
  const order: Side[] = t.spot.x > BOWL.cx ? ["right", "left"] : ["left", "right"];
  const pools = order.flatMap((side) => {
    const ring = rings[side];
    return ring ? [{ side, ring, shape: maskOf(body, ring) }] : [];
  });
  // Size counts for more where there is a pool to lose with it.
  const size = pools.length ? 1.35 : 1;
  type Best = { place: SaucePlace; rank: number; worth: number };
  let best = null as Best | null;
  /** What it spills on nearer food, all together, or Infinity past a limit or past the best place. */
  const spilt = (at: At, shape: Mask, base: number, most: number): number => {
    const room = (best ? (base - best.rank) / SPILL : Infinity) + 1 / STEPS;
    let sum = 0;
    for (const o of nearer) {
      sum += covered(o, shape, at, Math.min(most, room - sum));
      if (sum > room) return Infinity;
    }
    return Math.ceil(sum * STEPS) / STEPS;
  };
  for (const most of [MOST_COVERED, 1]) {
    for (const k of SCALES) {
      for (const nx of NUDGES) {
        for (const ny of fit.climb) {
          const cost = Math.abs(nx) * 0.8 + Math.abs(ny) * 0.5;
          // Nothing smaller or farther off beats a place that is clear of everything.
          if (best && best.rank === (pools.length ? 2 : 1) && size * k - cost <= best.worth)
            continue;
          const at = place(full * k, nx, ny);
          if (!starts(at)) continue;
          // Worked out once a place is worth it: most of them already spill more than the best one.
          let facts = null as { worth: number; held: boolean } | null;
          let inside = true;
          const add = (pool: boolean, side: Side, shape: Mask, drawn: (readonly number[])[]) => {
            const base = pool ? 2 : 1;
            const spill = spilt(at, shape, base, most);
            if (spill === Infinity || !inside) return;
            inside = every(body, at, fits);
            const [, ring] = drawn;
            if (!inside || (ring && !every(ring, at, fits))) return;
            facts ??= {
              worth:
                size * k -
                cost -
                2.5 * Math.max(0, natural - share(body, at, [own])) -
                1.5 * overhang(at) -
                share(body, at, poured),
              held: lyingOn(mask, at, own) >= HALF,
            };
            const clean = spill === 0 && drawn.every((d) => every(d, at, clear));
            // A mound rests on the front shoulder, half of it on the open base.
            if (!facts.held && !(clean && look === "mound")) return;
            const rank = clean ? base : base - SPILL * (spill + 1 / STEPS);
            const worth = facts.worth - (ring ? share(ring, at, poured) : 0);
            if (best && (rank < best.rank || (rank === best.rank && worth <= best.worth))) return;
            best = { place: { target: t.key, ...at, pool, side }, rank, worth };
          };
          for (const { side, ring, shape } of pools) add(true, side, shape, [body, ring]);
          if (!best?.place.pool) add(false, "left", mask, [body]);
        }
      }
    }
    if (best) break;
  }
  return best?.place ?? { target: t.key, ...place(full * 0.64, 0, 0), pool: false, side: "left" };
}

/** On the base, near `want`: clear of the food standing there and of the other sauce. */
function onBase(
  look: SauceLook,
  want: { x: number; y: number; scale: number },
  others: readonly Oval[],
  poured: readonly Oval[],
): SaucePlace {
  const rings = ringsOf(look);
  const ring = rings.puddle ?? rings.body ?? [];
  const mid = boundsOf(ring, { x: 0, y: 0, scale: 1 });
  const clear = (x: number, y: number) =>
    within(FOOD, x, y, -MARGIN) && !others.some((o) => within(o, x, y, MARGIN));
  let best = null as { at: At; worth: number } | null;
  const steps = others.length ? 12 : 0;
  for (const k of SCALES) {
    if (best && k <= best.worth) break;
    const scale = (want.scale * k * 200) / mid.rx;
    for (let i = -steps; i <= steps; i++) {
      for (let j = -steps; j <= steps; j++) {
        const at = {
          x: want.x + i * 25 - mid.cx * scale,
          y: want.y + j * 15 - mid.cy * scale,
          scale,
        };
        const near = k - (Math.abs(i) + Math.abs(j)) * 0.02;
        if ((best && near <= best.worth) || !every(ring, at, clear)) continue;
        const worth = near - 2 * share(ring, at, poured);
        if (!best || worth > best.worth) best = { at, worth };
      }
    }
  }
  const at = best?.at ?? { x: want.x, y: want.y, scale: want.scale * 0.28 };
  return { target: null, ...at, pool: ringsOf(look).puddle !== undefined, side: "left" };
}

const backToFront = (toppings: readonly SauceTarget[]): SauceTarget[] =>
  drawOrder(toppings.map((t) => t.spot)).flatMap((i) => toppings[i] ?? []);

export function placeSauces(
  looks: readonly SauceLook[],
  toppings: readonly SauceTarget[],
): SaucePlace[] {
  const drawn = backToFront(toppings);
  const front = [...drawn].reverse();
  const queue = [...front.filter((t) => t.protein), ...front.filter((t) => !t.protein)];
  const poured: Oval[] = [];
  return looks.map((look, i) => {
    const target = queue[i];
    let place: SaucePlace;
    if (target) {
      const nearer = drawn.slice(drawn.indexOf(target) + 1).map(ovalAt);
      place = onTopping(look, target, nearer, poured);
    } else {
      const only = queue[0];
      const pair = looks.length > 1;
      // Beside the topping's foot, else in the middle, two of them side by side.
      const want = only
        ? { x: only.spot.x + only.box.w * 0.55, y: only.spot.y + 40, scale: 0.75 }
        : {
            x: FOOD.cx + (pair ? (i === 0 ? -172 : 172) : 0),
            y: FOOD.cy + 8,
            scale: pair ? 0.8 : 1.25,
          };
      place = onBase(look, want, drawn.map(ovalAt), poured);
    }
    poured.push(...outlinesOf(look, place).map((ring) => boundsOf(ring, place)));
    return place;
  });
}

/** Where one sauce of a bowl goes. Its color is a live mix, so it is left out: see `paintSauce`. */
export type Pour = { look: SauceLook; place: SaucePlace; hit: Box };

/** A bowl's topping as something to pour on. */
export function sauceTarget(t: {
  key: string;
  protein: boolean;
  spot: Spot;
  art: ManifestEntry;
  portion: Portion;
}): SauceTarget {
  const { box } = portionImage(t.art, t.spot.size * pileScale(t.portion));
  return { key: t.key, protein: t.protein, spot: t.spot, box };
}

/** Where each topping is tapped, back to front (layers.tsx draws the same boxes). */
function tapBoxes(drawn: readonly SauceTarget[]): Box[] {
  return drawn.map(({ spot, box }) => {
    const crowded = drawn.some((o) => o.spot.y < spot.y);
    const w = Math.max(box.w, HIT_MIN);
    const h = crowded ? HIT_MIN : Math.max(box.h, HIT_MIN);
    return { x: spot.x - w / 2, y: spot.y - h, w, h };
  });
}

/** The bowl's first two sauces, each with its look, its place and where to tap it. */
export function pourSauces(sauces: readonly Sauce[], toppings: readonly SauceTarget[]): Pour[] {
  const looks = sauces.slice(0, 2).map(sauceLook);
  const taps = tapBoxes(backToFront(toppings));
  const pours = placeSauces(looks, toppings).flatMap((place, i) => {
    const look = looks[i];
    if (!look) return [];
    const rings = ringsOf(look);
    return [
      { look, place, mid: boundsOf((!place.target && rings.puddle) || rings.body || [], place) },
    ];
  });
  const hits = sauceHits(
    pours.map((p) => p.mid),
    taps,
  );
  return pours.flatMap(({ look, place }, i) => {
    const hit = hits[i];
    return hit ? [{ look, place, hit }] : [];
  });
}
