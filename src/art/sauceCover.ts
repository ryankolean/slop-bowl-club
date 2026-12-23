// What a sauce's outlines cover (T73): the geometry saucePlacement.ts weighs places with.
import type { SauceLook } from "../lib/sauceLook.ts";
import { SAUCE_SHAPES } from "./sauceShapes.ts";
import { BOWL } from "./types.ts";

/** Which way a sauce runs off its topping. */
export type Side = "left" | "right";
type Rings = Partial<Record<"body" | Side | "puddle", readonly number[]>>;

const SHAPE_OF = {
  zigzag: "zigzag",
  mound: "mound",
  blanket: "draped",
  glaze: "draped",
  wet: "wet",
} as const satisfies Record<SauceLook, keyof typeof SAUCE_SHAPES>;

/** The outlines a look is drawn with, in its own frame. */
export const ringsOf = (look: SauceLook): Rings => SAUCE_SHAPES[SHAPE_OF[look]].rings;

export type Oval = { cx: number; cy: number; rx: number; ry: number };
export const within = (o: Oval, x: number, y: number, grow = 0): boolean =>
  ((x - o.cx) / (o.rx + grow)) ** 2 + ((y - o.cy) / (o.ry + grow)) ** 2 < 1;

export type At = { x: number; y: number; scale: number };

export const every = (
  ring: readonly number[],
  at: At,
  ok: (x: number, y: number) => boolean,
): boolean => {
  for (let i = 0; i < ring.length; i += 2) {
    if (!ok(at.x + (ring[i] ?? 0) * at.scale, at.y + (ring[i + 1] ?? 0) * at.scale)) return false;
  }
  return true;
};

/** An oval of a sauce's own frame, where the bowl has it. */
export const move = (o: Oval, at: At): Oval => ({
  cx: at.x + o.cx * at.scale,
  cy: at.y + o.cy * at.scale,
  rx: o.rx * at.scale,
  ry: o.ry * at.scale,
});

/** The box around an outline, as an oval in the bowl. */
export function boundsOf(ring: readonly number[], at: At): Oval {
  const xs = ring.filter((_, i) => i % 2 === 0);
  const ys = ring.filter((_, i) => i % 2 === 1);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const o = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 };
  return move(o, at);
}

/** The share of an outline's own points that lie on any of these ovals. */
export const share = (ring: readonly number[], at: At, others: readonly Oval[]): number => {
  // Plain loops: this is most of the work of a place.
  let hit = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const x = at.x + (ring[i] ?? 0) * at.scale;
    const y = at.y + (ring[i + 1] ?? 0) * at.scale;
    for (const o of others) {
      const dx = (x - o.cx) / o.rx;
      const dy = (y - o.cy) / o.ry;
      if (dx * dx + dy * dy < 1) {
        hit++;
        break;
      }
    }
  }
  return (2 * hit) / Math.max(1, ring.length);
};

const GAP = 22;
const fillings = new Map<readonly number[], number[]>();

/** Points `GAP` apart all over the inside of an outline, x then y. Each is worked out once. */
function filling(ring: readonly number[]): number[] {
  const known = fillings.get(ring);
  if (known) return known;
  const { cx, cy, rx, ry } = boundsOf(ring, { x: 0, y: 0, scale: 1 });
  const points: number[] = [];
  for (let y = cy - ry + GAP / 2; y < cy + ry; y += GAP) {
    for (let x = cx - rx + GAP / 2; x < cx + rx; x += GAP) {
      let inside = false;
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [ax, ay] = [ring[i] ?? 0, ring[i + 1] ?? 0];
        const [bx, by] = [ring[j] ?? 0, ring[j + 1] ?? 0];
        if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) inside = !inside;
      }
      if (inside) points.push(x, y);
    }
  }
  fillings.set(ring, points);
  return points;
}

/** How much of an outline's area lies on any of these ovals. */
export const lyingOn = (ring: readonly number[], at: At, others: readonly Oval[]): number =>
  share(filling(ring), at, others);

/** How much of an oval an outline covers. */
export const covered = (ring: readonly number[], at: At, o: Oval): number => {
  const points = filling(ring);
  const area = (points.length / 2) * (GAP * at.scale) ** 2;
  return (share(points, at, [o]) * area) / (Math.PI * o.rx * o.ry);
};

/** The middle of what nearer ovals leave of one, and whether they hide any of it. */
export function middleOf(
  o: Oval,
  nearer: readonly Oval[],
): { x: number; y: number; hidden: boolean } {
  let [x, y, seen, all] = [0, 0, 0, 0];
  for (let u = -0.95; u < 1; u += 0.1) {
    for (let v = -0.95; v < 1; v += 0.1) {
      if (u * u + v * v >= 1) continue;
      all++;
      const [px, py] = [o.cx + u * o.rx, o.cy + v * o.ry];
      if (nearer.some((n) => within(n, px, py))) continue;
      seen++;
      x += px;
      y += py;
    }
  }
  if (!seen || seen === all) return { x: o.cx, y: o.cy, hidden: seen === 0 };
  return { x: x / seen, y: y / seen, hidden: true };
}

/** Room kept for the line and the shadow around an outline, in bowl units. */
export const MARGIN = 7;
const RIM: Oval = { cx: BOWL.cx, ...BOWL.rim };

/** Inside the canvas and in front of nothing the bowl's front lip hides. */
export const inBowl = (x: number, y: number): boolean =>
  x > MARGIN && x < BOWL.size - MARGIN && y > MARGIN && (y <= RIM.cy || within(RIM, x, y, -MARGIN));
