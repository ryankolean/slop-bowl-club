// Where each sauce goes (T73): the one calculation the live bowl, the hero, the painted bowls and the
// export share. A sauce sits on one topping, the protein first. It is poured last, so in a crowded bowl
// it may spill onto nearer food, but as little of it as its size allows.
import type { Portion, Sauce } from "../contracts/domain.ts";
import { sauceLook, type SauceLook } from "../lib/sauceLook.ts";
import { ovalOf, portionImage, SURFACE_BOX, type Box } from "./geometry.ts";
import { drawOrder, pileScale } from "./placement.ts";
import {
  boundsOf,
  covered,
  every,
  inBowl,
  lyingOn,
  MARGIN,
  middleOf,
  move,
  ringsOf,
  share,
  within,
  type At,
  type Oval,
  type Side,
} from "./sauceCover.ts";
import { sauceHits } from "./sauceHit.ts";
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
  side: Side;
};

/** The topping the shapes were drawn around: the width and height one unit of scale stands for. */
const DRAWN = { w: 350, h: 206 } as const;

/**
 * How a look sits on its topping. `size` is its scale against the topping; `top` how far below the
 * topping's top edge it starts, or `foot` how far below the resting line it stands, as shares of the
 * topping's height; `dx` its offset as a share of the width.
 */
const FIT: Record<SauceLook, { size: number; top?: number; foot?: number; dx: number }> = {
  zigzag: { size: 1, top: 0.1, dx: 0 },
  mound: { size: 0.82, foot: 0.12, dx: -0.1 },
  blanket: { size: 1, top: 0.08, dx: 0 },
  glaze: { size: 1, top: 0.08, dx: 0 },
  wet: { size: 1, top: 0.2, dx: 0 },
};

/** Against its full size. On a topping it is never smaller; on the base it may be, to fit beside one. */
const SIZES = [1, 0.94, 0.88, 0.85];
const BASE_SIZES = [...SIZES, 0.76, 0.7, 0.64];
/** Steps to the side and up or down, as shares of the topping's width and height. */
const ACROSS = [0, -0.06, 0.06, -0.12, 0.12, -0.18, 0.18];
const ALONG = [0, -0.06, 0.06, -0.12, 0.12, -0.18, 0.18, 0.24];
/** How far its middle may be from the middle of what shows, as a share of the topping's width. */
const OFF_CENTER = 0.18;
/** The most of any one nearer topping it covers where that is possible. */
const MOST_COVERED = 1 / 3;
/** What a full step costs a place: to the side, up or down, and hanging past the topping. */
const ACROSS_COST = 0.8;
const ALONG_COST = 0.5;
const OVERHANG_COST = 1.5;
/** What room for a pool is worth on an open topping, against a full size of 1. */
const POOL_WORTH = 0.35;
/** Added to the food covered, so a place over a limit loses to any place within it. */
const OVER_COVERED = 9;
const OVER_OFF_CENTER = 99;
/** The least of a pool that lies off its own topping. */
const POOL_OFF = 0.7;
/** The most of a pool that lies on nearer food: the rest shows it reached the base. */
const POOL_ON_FOOD = 0.5;

const FOOD: Oval = ovalOf(SURFACE_BOX);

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

const sum = (values: readonly number[]): number => values.reduce((all, v) => all + v, 0);

/**
 * On a topping: big, and centered on what shows of it. Of the few places that are, the one that covers
 * the least nearer food, then the largest and most centered. In a `roomy` bowl, or on a topping that
 * nothing hides, it lies where the look lies best, which leaves room for its pool.
 */
function onTopping(
  look: SauceLook,
  t: SauceTarget,
  nearer: readonly Oval[],
  poured: readonly Oval[],
  roomy: boolean,
): SaucePlace {
  const rings = ringsOf(look);
  const body = rings.body ?? [];
  const fit = FIT[look];
  const { w, h } = t.box;
  const full = fit.size * Math.min(w / DRAWN.w, (1.1 * h) / DRAWN.h);
  const mid = boundsOf(body, { x: 0, y: 0, scale: 1 });
  const own = ovalAt(t);
  const shows = middleOf(own, nearer);
  const sides: Side[] = t.spot.x > BOWL.cx ? ["right", "left"] : ["left", "right"];

  const search = (open: boolean): SaucePlace | null => {
    const shift = open ? { x: 0, y: 0 } : { x: shows.x - own.cx, y: shows.y - own.cy };
    const home = (scale: number): At => {
      // What hides the front of a topping hides the shoulder a mound rests on: it goes in the middle.
      if (!open && fit.foot !== undefined)
        return { x: shows.x - mid.cx * scale, y: shows.y - mid.cy * scale, scale };
      const top = h * ((fit.top ?? 0) - 1) - (mid.cy - mid.ry) * scale;
      const y = fit.foot === undefined ? top : h * fit.foot;
      return { x: t.spot.x + fit.dx * w + shift.x, y: t.spot.y + y + shift.y, scale };
    };
    // It piles up on the topping, so on an open one it may stand a little higher.
    const ledge = t.spot.y - h * (look === "mound" && open ? 1.15 : 1.03);
    const fits = (x: number, y: number) => y > ledge && inBowl(x, y);
    const clear = (x: number, y: number) => !nearer.some((o) => within(o, x, y, MARGIN));
    /** The side a pool fits on from here, and what is against it. */
    const poolAt = (at: At, spill: readonly number[]) =>
      sides
        .flatMap((side) => {
          const ring = rings[side];
          if (!ring || !every(ring, at, fits)) return [];
          const more = nearer.map((o) => covered(ring, at, o));
          if (more.some((v, i) => v + (spill[i] ?? 0) > MOST_COVERED)) return [];
          return [{ side, ring, cost: sum(more) + share(ring, at, poured) }];
        })
        .sort((a, b) => a.cost - b.cost)[0];

    let best = null as { at: At; spill: number[]; total: number; worth: number } | null;
    for (const k of SIZES) {
      const from = home(full * k);
      for (const nx of ACROSS) {
        for (const ny of ALONG) {
          const ideal =
            k * (open ? 1 + POOL_WORTH : 1) -
            ACROSS_COST * Math.abs(nx) -
            ALONG_COST * Math.abs(ny);
          if (best?.total === 0 && ideal <= best.worth) continue;
          const at = { ...from, x: from.x + nx * w, y: from.y + ny * h };
          const { cx, cy, rx, ry } = move(mid, at);
          if (cy - ry <= ledge) continue;
          const off = !open && Math.hypot(cx - shows.x, cy - shows.y) > OFF_CENTER * w;
          if (off && best && best.total < OVER_OFF_CENTER) continue;
          if (!every(body, at, fits) || (open && !every(body, at, clear))) continue;
          const spill = nearer.map((o) => covered(body, at, o));
          const overhang = Math.max(0, Math.abs(cx - own.cx) + rx - own.rx) / w;
          // Hanging past the topping is as bad as covering food. Under a tenth apart is the same: then
          // the bigger, better centered place wins.
          const total =
            Math.round((sum(spill) + (open ? 0 : overhang)) * 10) / 10 +
            (Math.max(0, ...spill) > MOST_COVERED ? OVER_COVERED : 0) +
            (off ? OVER_OFF_CENTER : 0);
          if (best && total > best.total) continue;
          const pool = open ? poolAt(at, spill) : undefined;
          const worth =
            ideal -
            (open && !pool ? POOL_WORTH * k : 0) -
            (pool?.cost ?? 0) -
            OVERHANG_COST * overhang -
            share(body, at, poured);
          if (!best || total < best.total || worth > best.worth) best = { at, spill, total, worth };
        }
      }
    }
    if (!best && open) return null;
    const at = best?.at ?? home(full * 0.85);
    const pool = poolAt(at, best?.spill ?? []);
    // A pool on the topping it ran off, or all on other food, would look like a stand.
    const lies =
      pool &&
      lyingOn(pool.ring, at, [own]) <= 1 - POOL_OFF &&
      lyingOn(pool.ring, at, nearer) <= POOL_ON_FOOD;
    return { target: t.key, ...at, pool: lies === true, side: pool?.side ?? "left" };
  };
  return ((roomy || !shows.hidden) && search(true)) || (search(false) as SaucePlace);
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
  for (const k of BASE_SIZES) {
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
      place = onTopping(look, target, nearer, poured, drawn.length < 3);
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

/** The bowl's first two sauces, each with its look, its place and where to tap it. */
export function pourSauces(sauces: readonly Sauce[], toppings: readonly SauceTarget[]): Pour[] {
  const looks = sauces.slice(0, 2).map(sauceLook);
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
    backToFront(toppings),
  );
  return pours.flatMap(({ look, place }, i) => {
    const hit = hits[i];
    return hit ? [{ look, place, hit }] : [];
  });
}
