// Where each sauce goes and what it draws (T73): the one calculation the live bowl, the hero, the
// painted bowls and the export share. A sauce sits on one topping, the protein first, and never paints
// over food standing nearer the front. Sauce layers are drawn after every topping, so that comes from
// where the shape goes: it is tried a little smaller and to the side until it clears them.
import type { Portion, Sauce } from "../contracts/domain.ts";
import { sauceLook, type SauceLook } from "../lib/sauceLook.ts";
import { fmt, HIT_MIN, ovalOf, portionImage, SURFACE_BOX, type Box } from "./geometry.ts";
import { drawOrder, pileScale } from "./placement.ts";
import { sauceInks, type SauceInk } from "./sauceInks.ts";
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

type Oval = { cx: number; cy: number; rx: number; ry: number };
type Side = SaucePlace["side"];
type Rings = Partial<Record<"body" | Side | "puddle", readonly number[]>>;
type Piece = { part: string; tones: Partial<Record<string, string>>; at?: At | undefined };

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
const SCALES = [
  1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64, 0.58, 0.52, 0.46, 0.4, 0.34, 0.28, 0.22, 0.17, 0.12,
];
const NUDGES = [
  0, -0.06, 0.06, -0.12, 0.12, -0.18, 0.18, -0.24, 0.24, -0.3, 0.3, -0.36, 0.36, -0.42, 0.42,
];
/** What a pool is worth against size: a sauce up to a third smaller, not more. */
const POOL_WORTH = 0.35;

const within = (o: Oval, x: number, y: number, grow = 0): boolean =>
  ((x - o.cx) / (o.rx + grow)) ** 2 + ((y - o.cy) / (o.ry + grow)) ** 2 < 1;

const RIM: Oval = { cx: BOWL.cx, ...BOWL.rim };
const FOOD: Oval = ovalOf(SURFACE_BOX);

/** Inside the canvas and in front of nothing the bowl's front lip hides. */
const inBowl = (x: number, y: number): boolean =>
  x > MARGIN && x < BOWL.size - MARGIN && y > MARGIN && (y <= RIM.cy || within(RIM, x, y, -MARGIN));

const ovalAt = (t: SauceTarget): Oval => {
  const o = ovalOf(t.box);
  return { ...o, cx: o.cx + t.spot.x, cy: o.cy + t.spot.y };
};

type At = { x: number; y: number; scale: number };

const every = (ring: readonly number[], at: At, ok: (x: number, y: number) => boolean): boolean => {
  for (let i = 0; i < ring.length; i += 2) {
    if (!ok(at.x + (ring[i] ?? 0) * at.scale, at.y + (ring[i + 1] ?? 0) * at.scale)) return false;
  }
  return true;
};

/** The box around an outline, as an oval in the bowl. */
function boundsOf(ring: readonly number[], at: At): Oval {
  const xs = ring.filter((_, i) => i % 2 === 0);
  const ys = ring.filter((_, i) => i % 2 === 1);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return {
    cx: at.x + ((x0 + x1) / 2) * at.scale,
    cy: at.y + ((y0 + y1) / 2) * at.scale,
    rx: ((x1 - x0) / 2) * at.scale,
    ry: ((y1 - y0) / 2) * at.scale,
  };
}

/** The outlines a placed sauce draws, for keeping the next one off it. */
function outlinesOf(look: SauceLook, p: SaucePlace): (readonly number[])[] {
  const rings = ringsOf(look);
  if (p.target === null) return [rings.puddle ?? rings.body ?? []];
  return [rings.body ?? [], (p.pool && rings[p.side]) || []].filter((r) => r.length > 0);
}

const share = (ring: readonly number[], at: At, others: readonly Oval[]): number => {
  let hit = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const x = at.x + (ring[i] ?? 0) * at.scale;
    const y = at.y + (ring[i + 1] ?? 0) * at.scale;
    if (others.some((o) => within(o, x, y))) hit++;
  }
  return (2 * hit) / Math.max(1, ring.length);
};

/** On a topping: as large and as centered as the food in front of it allows. */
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
  const clear = (x: number, y: number) =>
    y > ledge && inBowl(x, y) && !nearer.some((o) => within(o, x, y, MARGIN));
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
  const sides: Side[] = t.spot.x > BOWL.cx ? ["right", "left"] : ["left", "right"];
  let best = null as { place: SaucePlace; worth: number } | null;
  for (const k of SCALES) {
    if (best && k * (1 + POOL_WORTH) < best.worth) break;
    const scale = full * k;
    for (const nx of NUDGES) {
      for (const ny of fit.climb) {
        const at = place(scale, nx, ny);
        const cost = Math.abs(nx) * 0.8 + Math.abs(ny) * 0.5;
        if (best && k * (1 + POOL_WORTH) - cost <= best.worth) continue;
        if (!every(body, at, clear)) continue;
        const add = (pool: boolean, side: Side, worth: number) => {
          if (best && worth <= best.worth) return;
          best = { place: { target: t.key, ...at, pool, side }, worth };
        };
        const off = Math.max(0, natural - share(body, at, [own]));
        const worth = k - cost - 2.5 * off - 1.5 * overhang(at) - share(body, at, poured);
        add(false, "left", worth);
        for (const side of sides) {
          const ring = rings[side];
          if (ring && every(ring, at, clear))
            add(true, side, worth + POOL_WORTH * k - share(ring, at, poured));
        }
      }
    }
  }
  // The food in front hides the whole topping, so its sauce goes unseen too: a speck at the top edge.
  const speck = { x: t.spot.x, y: t.spot.y - h - top * full * 0.05, scale: full * 0.05 };
  return best?.place ?? { target: t.key, ...speck, pool: false, side: "left" };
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
        const worth = k - (Math.abs(i) + Math.abs(j)) * 0.02 - 2 * share(ring, at, poured);
        if (best && worth <= best.worth) continue;
        if (every(ring, at, clear)) best = { at, worth };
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

/** One flat shape. */
export type SaucePaint = { d: string; fill: string; opacity: number; transform: string | null };
/** What moves together: `shade`, `body`, `drips`, `pool` or `highlight`. */
export type SaucePart = { part: string; paint: SaucePaint[] };

/** Where one sauce of a bowl goes. Its color is a live mix, so it is left out: see `paintSauce`. */
export type Pour = { look: SauceLook; place: SaucePlace; hit: Box };

/** The pieces a placed sauce shows, in painting order. */
function piecesOf(look: SauceLook, p: SaucePlace): Piece[] {
  if (look === "zigzag") {
    const s = SAUCE_SHAPES.zigzag.pieces;
    return [s.body, s.shine];
  }
  if (look === "mound") {
    const s = SAUCE_SHAPES.mound.pieces;
    return [s.base, s.middle, s.top, s.shine];
  }
  if (look === "wet") {
    const s = SAUCE_SHAPES.wet.pieces;
    if (p.target === null) return [s.puddle, s.puddleShine];
    if (!p.pool) return [s.body, s.drips, s.shine];
    const at = p.side === "right" ? SAUCE_SHAPES.wet.toRight : undefined;
    return [{ ...s.left, at }, { ...s.leftShine, at }, s.poured, s.drips, s.shine];
  }
  const s = SAUCE_SHAPES.draped.pieces;
  if (p.target === null) return [s.puddle, s.puddleShine];
  const pool = p.side === "left" ? [s.left, s.leftShine] : [s.right, s.rightShine];
  return [s.body, s.drips, s.shine, ...(p.pool ? pool : [])];
}

const frame = (at: At): string => `translate(${fmt(at.x)} ${fmt(at.y)}) scale(${fmt(at.scale)})`;

/** A placed sauce in its color: its parts in painting order, inside a group moved by `transform`. */
export function paintSauce(
  color: string,
  { look, place }: Pour,
): { transform: string; parts: SaucePart[] } {
  const inks = sauceInks(color, look);
  const pieces = piecesOf(look, place);
  const paint = (list: SauceInk[], tones: Piece["tones"], at?: At): SaucePaint[] =>
    list.flatMap(({ outline, fill, opacity, move }) => {
      const d = tones[outline];
      const own = move ? `translate(${fmt(move.x)} ${fmt(move.y)})` : null;
      const transform = at ? frame(at) + (own ?? "") : own;
      return d ? [{ d, fill, opacity, transform }] : [];
    });
  const drawPieces = (list: SauceInk[]): SaucePart[] =>
    pieces
      .map(({ part, tones, at }) => ({ part, paint: paint(list, tones, at) }))
      .filter((p) => p.paint.length > 0);
  // A mound's tiers shade each other, and a thin sauce is see-through: both paint piece by piece.
  if (look === "mound" || look === "wet")
    return { transform: frame(place), parts: drawPieces(inks) };
  // Any other look is one melted body, so all its pieces share one shadow under it and one set of
  // lights over it. That is what keeps two pools in a full bowl inside the node budget.
  const whole = (on: SauceInk["on"]): SaucePaint[] =>
    inks
      .filter((ink) => ink.on === on)
      .flatMap((ink) => {
        const d = pieces.map((p) => p.tones[ink.outline] ?? "").join("");
        return paint([ink], { [ink.outline]: d });
      });
  const parts = [
    { part: "shade", paint: whole("under") },
    ...drawPieces(inks.filter((ink) => ink.on === undefined)),
    { part: "highlight", paint: whole("over") },
  ];
  return { transform: frame(place), parts };
}

/** The placed sauce as one plain shape, for a bowl too small or too early to paint. */
export function sauceSilhouette({ look, place }: Pour): { transform: string; d: string } {
  // The thin pool on the right has a frame of its own, so the plain shape goes without it.
  const d = piecesOf(look, place).flatMap(({ tones, at }) => (at ? [] : (tones["line"] ?? [])));
  return { transform: frame(place), d: d.join("") };
}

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

const HIT_STEP = 20;
/** Sample points across a tap area, for how much of it is still reached. */
const GRID = [0.05, 0.18, 0.31, 0.44, 0.56, 0.69, 0.82, 0.95];

const inside = (b: Box, x: number, y: number) =>
  x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;

/** Where each topping is tapped, back to front (layers.tsx draws the same boxes). */
function tapBoxes(drawn: readonly SauceTarget[]): Box[] {
  return drawn.map(({ spot, box }) => {
    const crowded = drawn.some((o) => o.spot.y < spot.y);
    const w = Math.max(box.w, HIT_MIN);
    const h = crowded ? HIT_MIN : Math.max(box.h, HIT_MIN);
    return { x: spot.x - w / 2, y: spot.y - h, w, h };
  });
}

/**
 * Where a finger taps the sauce: a square around the sauce's middle, slid to where it leaves the
 * toppings the most of themselves to tap. It covers the toppings, being drawn after them.
 */
function sauceHit(
  look: SauceLook,
  place: SaucePlace,
  drawn: readonly SauceTarget[],
  taken: readonly Box[],
): Box {
  const rings = ringsOf(look);
  const mid = boundsOf((place.target === null && rings.puddle) || rings.body || [], place);
  const boxes = tapBoxes(drawn);
  const seen = boxes.map((b, i) =>
    GRID.flatMap((u) => GRID.map((v) => ({ x: b.x + u * b.w, y: b.y + v * b.h }))).filter(
      (q) => !boxes.slice(i + 1).some((near) => inside(near, q.x, q.y)),
    ),
  );
  const slide = 100;
  let best = null as { box: Box; cost: number } | null;
  for (let dx = -slide; dx <= slide; dx += HIT_STEP) {
    for (let dy = -slide; dy <= slide; dy += HIT_STEP) {
      const [cx, cy] = [mid.cx + dx, mid.cy + dy];
      const box = { x: cx - HIT_MIN / 2, y: cy - HIT_MIN / 2, w: HIT_MIN, h: HIT_MIN };
      const right = box.x + box.w;
      const foot = box.y + box.h;
      if (box.x < 0 || box.y < 0 || right > BOWL.size) continue;
      // The front lip cuts taps as it cuts paint.
      if (foot > RIM.cy && !(within(RIM, box.x, foot) && within(RIM, right, foot))) continue;
      const lost = seen.map((pts) =>
        pts.length
          ? pts.filter((q) => [box, ...taken].some((b) => inside(b, q.x, q.y))).length / pts.length
          : 0,
      );
      const overlap = taken.reduce(
        (sum, b) =>
          sum +
          (Math.max(0, Math.min(right, b.x + b.w) - Math.max(box.x, b.x)) *
            Math.max(0, Math.min(foot, b.y + b.h) - Math.max(box.y, b.y))) /
            (HIT_MIN * HIT_MIN),
        0,
      );
      const cost =
        3 * Math.max(0, ...lost) +
        lost.reduce((sum, v) => sum + v, 0) +
        4 * overlap +
        (Math.abs(dx) + Math.abs(dy)) / 1000;
      if (!best || cost < best.cost) best = { box, cost };
    }
  }
  const x = Math.min(BOWL.size - HIT_MIN, Math.max(0, mid.cx - HIT_MIN / 2));
  return best?.box ?? { x, y: Math.max(0, mid.cy - HIT_MIN), w: HIT_MIN, h: HIT_MIN };
}

/** The bowl's first two sauces, each with its look, its place and where to tap it. */
export function pourSauces(sauces: readonly Sauce[], toppings: readonly SauceTarget[]): Pour[] {
  const looks = sauces.slice(0, 2).map(sauceLook);
  const drawn = backToFront(toppings);
  const places = placeSauces(looks, toppings);
  const hits: Box[] = [];
  // Twice, so the first sauce's area also makes room for the second's.
  for (let round = 0; round < 2; round++) {
    places.forEach((place, i) => {
      const others = hits.filter((_, n) => n !== i);
      hits[i] = sauceHit(looks[i] ?? "wet", place, drawn, others);
    });
  }
  return places.flatMap((place, i) => {
    const [look, hit] = [looks[i], hits[i]];
    return look && hit ? [{ look, place, hit }] : [];
  });
}
