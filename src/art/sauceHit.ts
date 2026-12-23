// Where a finger taps a sauce (T73). The area lies over the toppings, being drawn after them, so it is
// slid to where it leaves every one of them the largest square to tap.
import { HIT_MIN, type Box } from "./geometry.ts";
import { BOWL, type Spot } from "./types.ts";

const STEP = 25;
/** The sauce's middle stays inside its area. */
const SLIDE = 125;
const CELL = 16;
/** 24 px on the 176 px bowl of a 375 px phone: more than this earns a topping nothing. */
const ENOUGH = 140;

const holds = (b: Box, x: number, y: number): boolean =>
  x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;

/** The front lip cuts taps as it cuts paint. */
const onFood = (x: number, y: number): boolean =>
  y <= BOWL.rim.cy ||
  ((x - BOWL.cx) / BOWL.rim.rx) ** 2 + ((y - BOWL.rim.cy) / BOWL.rim.ry) ** 2 <= 1;

type Grid = Box & { columns: number; rows: number; free: Uint8Array; whole: number };

/** The cells of a tap area that no area in `over` covers. */
function gridOf(b: Box, over: readonly Box[]): Grid {
  const [columns, rows] = [Math.floor(b.w / CELL), Math.floor(b.h / CELL)];
  const free = new Uint8Array(columns * rows);
  for (let n = 0; n < free.length; n++) {
    const x = b.x + ((n % columns) + 0.5) * CELL;
    const y = b.y + (Math.floor(n / columns) + 0.5) * CELL;
    free[n] = onFood(x, y) && !over.some((o) => holds(o, x, y)) ? 1 : 0;
  }
  const grid = { ...b, columns, rows, free };
  return { ...grid, whole: squareLeft(grid, null) };
}

const sizes = new Uint8Array(4096);

/** The side of the largest square one or two areas leave of a grid, up to `ENOUGH`. */
function squareLeft(g: Omit<Grid, "whole">, a: Box | null, b: Box | null = null): number {
  const { x, y, columns, rows, free } = g;
  let best = 0;
  for (let n = 0, r = 0; r < rows; r++) {
    const cy = y + (r + 0.5) * CELL;
    const overA = a !== null && cy > a.y && cy < a.y + a.h ? a : null;
    const overB = b !== null && cy > b.y && cy < b.y + b.h ? b : null;
    for (let c = 0; c < columns; c++, n++) {
      const cx = x + (c + 0.5) * CELL;
      let size = 0;
      if (
        free[n] === 1 &&
        !(overA && cx > overA.x && cx < overA.x + overA.w) &&
        !(overB && cx > overB.x && cx < overB.x + overB.w)
      ) {
        size = 1;
        if (c && r) {
          const [left, up] = [sizes[n - 1] ?? 0, sizes[n - columns] ?? 0];
          const corner = sizes[n - columns - 1] ?? 0;
          size += left < up ? (left < corner ? left : corner) : up < corner ? up : corner;
        }
      }
      sizes[n] = size;
      if (size > best) best = size;
    }
  }
  return Math.min(ENOUGH, best * CELL);
}

const touch = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

type Middle = { cx: number; cy: number };
/** A place for an area: what it leaves of each topping on its own, and how far it slid. */
type Option = { box: Box; left: number[]; far: number };

function optionsFor({ cx, cy }: Middle, grids: readonly Grid[]): Option[] {
  const options: Option[] = [];
  for (let dx = -SLIDE; dx <= SLIDE; dx += STEP) {
    for (let dy = -SLIDE; dy <= SLIDE; dy += STEP) {
      const [x, y] = [cx + dx - HIT_MIN / 2, cy + dy - HIT_MIN / 2];
      const [right, foot] = [x + HIT_MIN, y + HIT_MIN];
      if (x < 0 || y < 0 || right > BOWL.size || !onFood(x, foot) || !onFood(right, foot)) continue;
      const box = { x, y, w: HIT_MIN, h: HIT_MIN };
      const left = grids.map((g) => (touch(box, g) ? squareLeft(g, box) : g.whole));
      options.push({ box, left, far: (Math.abs(dx) + Math.abs(dy)) / 100 });
    }
  }
  if (options.length) return options;
  const x = Math.min(BOWL.size - HIT_MIN, Math.max(0, cx - HIT_MIN / 2));
  const box = { x, y: Math.max(0, cy - HIT_MIN), w: HIT_MIN, h: HIT_MIN };
  return [{ box, left: grids.map((g) => squareLeft(g, box)), far: 0 }];
}

/** What the first of two areas keeps under the second: the wider strip beside it. */
function crossing(a: Box, b: Box): { kept: number; crossed: number } {
  const across = HIT_MIN - Math.abs(a.x - b.x);
  const down = HIT_MIN - Math.abs(a.y - b.y);
  if (across <= 0 || down <= 0) return { kept: ENOUGH, crossed: 0 };
  return {
    kept: Math.min(ENOUGH, HIT_MIN - Math.min(across, down)),
    crossed: (across * down) / 2000,
  };
}

/** The least any of them keeps, then what they all keep. */
function worthOf(sides: readonly number[], far: number): number {
  let [least, sum] = [ENOUGH, 0];
  for (const side of sides) {
    if (side < least) least = side;
    sum += side;
  }
  return least + sum / (10 * Math.max(1, sides.length)) - far;
}

/** Where each topping is tapped, back to front (layers.tsx draws the same boxes). */
function tapBoxes(drawn: readonly { spot: Spot; box: Box }[]): Box[] {
  return drawn.map(({ spot, box }) => {
    const crowded = drawn.some((o) => o.spot.y < spot.y);
    const w = Math.max(box.w, HIT_MIN);
    const h = crowded ? HIT_MIN : Math.max(box.h, HIT_MIN);
    return { x: spot.x - w / 2, y: spot.y - h, w, h };
  });
}

/**
 * The tap areas of a bowl's one or two sauces, each around its sauce's middle, chosen together. `drawn`
 * is the toppings, back to front.
 */
export function sauceHits(
  middles: readonly Middle[],
  drawn: Parameters<typeof tapBoxes>[0],
): Box[] {
  const taps = tapBoxes(drawn);
  const grids = taps.map((b, i) => gridOf(b, taps.slice(i + 1)));
  const [first = [], second] = middles.map((m) => optionsFor(m, grids));
  type Best = { boxes: Box[]; worth: number };
  let best = null as Best | null;
  if (!second) {
    for (const { box, left, far } of first) {
      const worth = worthOf(left, far);
      if (!best || worth > best.worth) best = { boxes: [box], worth };
    }
    return best?.boxes ?? [];
  }
  const mostOf = (a: Option, b: Option): number => {
    let [least, sum] = [ENOUGH, 0];
    for (let i = 0; i < a.left.length; i++) {
      const side = Math.min(a.left[i] ?? 0, b.left[i] ?? 0);
      if (side < least) least = side;
      sum += side;
    }
    const { kept, crossed } = crossing(a.box, b.box);
    return (
      Math.min(least, kept) + (sum + kept) / (10 * (a.left.length + 1)) - a.far - b.far - crossed
    );
  };
  const tryPair = (a: Option, b: Option) => {
    const { kept, crossed } = crossing(a.box, b.box);
    const sides = [...a.left.map((v, i) => Math.min(v, b.left[i] ?? 0)), kept];
    const far = a.far + b.far + crossed;
    for (const [i, g] of grids.entries()) {
      if (best && worthOf(sides, far) <= best.worth) return;
      if (touch(a.box, g) && touch(b.box, g)) sides[i] = squareLeft(g, a.box, b.box);
    }
    const worth = worthOf(sides, far);
    if (!best || worth > best.worth) best = { boxes: [a.box, b.box], worth };
  };
  // Both together leave at most what either leaves alone, so the likeliest pairs settle it early.
  let bar = -Infinity;
  const likely: { a: Option; b: Option; most: number }[] = [];
  for (const a of first) {
    for (const b of second) {
      const most = mostOf(a, b);
      if (most <= bar) continue;
      likely.push({ a, b, most });
      if (likely.length % 40 === 1) {
        tryPair(a, b);
        bar = best?.worth ?? bar;
      }
    }
  }
  likely.sort((p, q) => q.most - p.most);
  for (const { a, b, most } of likely) {
    if (most <= (best?.worth ?? -Infinity)) break;
    tryPair(a, b);
  }
  return best?.boxes ?? [];
}
