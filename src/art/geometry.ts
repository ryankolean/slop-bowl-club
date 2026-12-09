// Pure bowl geometry in the C6 viewBox (0 0 1000 1000), shared by the live bowl's JSX layers
// (layers.tsx, sauce.tsx) and the export render's SVG string (export/svg.ts). No JSX, so Node renders
// (T37) and the export can use it without React.
import type { Portion } from "../contracts/domain.ts";
import { mulberry32, seedFrom } from "../lib/rng.ts";
import { BOWL, type FloorHalf, type ManifestEntry, type Spot } from "./types.ts";

export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

/** Two decimals: short attributes, and the error is far below a device pixel. */
export const fmt = (n: number): string => String(Math.round(n * 100) / 100);

export function polarXY(theta: number, r: number): Point {
  return { x: BOWL.cx + r * Math.sin(theta), y: BOWL.cy - r * Math.cos(theta) };
}

function circlePath(r: number, sweep: 0 | 1): string {
  const { cx, cy } = BOWL;
  return `M${fmt(cx)} ${fmt(cy - r)}A${fmt(r)} ${fmt(r)} 0 1 ${sweep} ${fmt(cx)} ${fmt(cy + r)}A${fmt(r)} ${fmt(r)} 0 1 ${sweep} ${fmt(cx)} ${fmt(cy - r)}Z`;
}

/** The floor area for one base: the whole floor, or the left or right half. */
export function floorPath(half: FloorHalf): string {
  const { cx, cy, floor: r } = BOWL;
  if (half === "full") return circlePath(r, 1);
  const sweep = half === "right" ? 1 : 0;
  return `M${fmt(cx)} ${fmt(cy - r)}A${fmt(r)} ${fmt(r)} 0 0 ${sweep} ${fmt(cx)} ${fmt(cy + r)}Z`;
}

/** The rim box: a base-in-bowl image fills it, the way the empty bowl art does. */
export const RIM_BOX: Box = {
  x: BOWL.cx - BOWL.rim,
  y: BOWL.cy - BOWL.rim,
  w: 2 * BOWL.rim,
  h: 2 * BOWL.rim,
};

export const FLOOR_BOX: Box = {
  x: BOWL.cx - BOWL.floor,
  y: BOWL.cy - BOWL.floor,
  w: 2 * BOWL.floor,
  h: 2 * BOWL.floor,
};

/** Half the bowl's width either side of the soft seam between two bases (brand guide: 4 px). */
export const SEAM = 4;

/**
 * The mask area for one of two bases: that half of the canvas plus the seam. Its fill is the seam
 * gradient, so the two images cross-fade over the middle 4 units instead of meeting on a hard line.
 */
export function halfMaskPath(half: Exclude<FloorHalf, "full">): string {
  const { cx, size } = BOWL;
  const x0 = half === "left" ? 0 : cx - SEAM;
  const x1 = half === "left" ? cx + SEAM : size;
  return `M${fmt(x0)} 0H${fmt(x1)}V${fmt(size)}H${fmt(x0)}Z`;
}

/** The seam gradient's ends, in viewBox units: opaque on the base's own side. */
export function seamGradient(half: Exclude<FloorHalf, "full">): { x1: number; x2: number } {
  return half === "left"
    ? { x1: BOWL.cx + SEAM / 2, x2: BOWL.cx - SEAM / 2 }
    : { x1: BOWL.cx - SEAM / 2, x2: BOWL.cx + SEAM / 2 };
}

/**
 * How a base is drawn: a kit's base-in-bowl image fills the rim box (it brings its own bowl); a
 * placeholder hero is cropped into the floor area, as before kits existed.
 */
export function baseImage(art: ManifestEntry): { src: string; box: Box; inBowl: boolean } {
  if (art.base) return { src: art.base.src, box: RIM_BOX, inBowl: true };
  return { src: art.hero.src, box: FLOOR_BOX, inBowl: false };
}

/** Where the base scales from in its entrance: the middle of its half. */
export function floorCentroid(half: FloorHalf): Point {
  const shift = half === "full" ? 0 : (4 * BOWL.floor) / (3 * Math.PI);
  return { x: BOWL.cx + (half === "left" ? -shift : shift), y: BOWL.cy };
}

/** Scale by `s` around `c`, written so it equals GSAP's matrix for `scale` with that svgOrigin. */
export function scaleAround(c: Point, s: number): string {
  return `matrix(${fmt(s)} 0 0 ${fmt(s)} ${fmt(c.x * (1 - s))} ${fmt(c.y * (1 - s))})`;
}

/**
 * The shared soft portion shadow, light from the upper left (brand guide section 3). A Light
 * portion sits low with a faint shadow; Extra sits fuller with a deeper one (spec: Light / Regular /
 * Extra must be readable from the bowl alone).
 */
export const PORTION_SHADOW: Readonly<
  Record<Portion, { dx: number; dy: number; blur: number; opacity: number }>
> = {
  light: { dx: 5, dy: 8, blur: 6, opacity: 0.22 },
  regular: { dx: 6, dy: 10, blur: 8, opacity: 0.28 },
  extra: { dx: 9, dy: 15, blur: 10, opacity: 0.38 },
};

export function shadowId(prefix: string, portion: Portion): string {
  return `${prefix}-shadow-${portion}`;
}

/** A placeholder hero is a full square photo, so it is cropped round at this share of the spot. */
const ROUND_SHARE = 0.86;

/**
 * A topping's image and its box in the portion's own frame (centered on 0 0, before rotation):
 * a kit's portion cutout with its long edge on `size`, or a placeholder hero cropped round.
 */
export function portionImage(
  art: ManifestEntry,
  size: number,
): { src: string; box: Box; round: number | null } {
  if (art.portion) {
    const { w, h } = art.portion;
    const k = size / Math.max(w, h, 1);
    return { src: art.portion.src, box: centered(w * k, h * k), round: null };
  }
  const d = size * ROUND_SHARE;
  return { src: art.hero.src, box: centered(d, d), round: d / 2 };
}

function centered(w: number, h: number): Box {
  return { x: -w / 2, y: -h / 2, w, h };
}

/** The circle the outline, the hit area and the slow-image fallback draw, in the portion's frame. */
export function portionRadius(size: number): number {
  return (size * ROUND_SHARE) / 2;
}

/** The spot's position: the outer group a reflow moves. Matches GSAP's x and y. */
export function spotTransform(spot: Spot): string {
  return `translate(${fmt(spot.x)} ${fmt(spot.y)})`;
}

/** The portion's turn and Portion scale around its center; a reflow or a portion change tweens it. */
export function poseTransform(rot: number, scale: number): string {
  return `rotate(${fmt(rot)}) scale(${fmt(scale)})`;
}

/** The filtered badge sits on the rim side of the spot, clear of the portion's middle. */
export function badgePoint(spot: Spot): Point {
  const dx = spot.x - BOWL.cx;
  const dy = spot.y - BOWL.cy;
  const len = Math.hypot(dx, dy) || 1;
  const out = portionRadius(spot.size) * 0.7;
  return { x: (dx / len) * out, y: (dy / len) * out };
}

// Sauce geometry. Diagonal half-length and wave, in viewBox units: the drizzle stays inside the floor.
const DRIZZLE = { half: 310, amp: 26, waves: 3.5, points: 36 } as const;
export const SAUCE_STROKE = { edge: 26, color: 19, highlight: 5 } as const;
export const HIGHLIGHT_SHIFT = { x: -4, y: -5 } as const;
export const DOLLOP_R = 82;

/** A wavy line through the center: sauce 0 runs top-left to bottom-right, sauce 1 the other way. */
export function drizzlePath(index: number): string {
  const angle = index % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const pts: string[] = [];
  for (let i = 0; i <= DRIZZLE.points; i++) {
    const t = i / DRIZZLE.points;
    const along = -DRIZZLE.half + 2 * DRIZZLE.half * t;
    // Tapers to the ends so the line starts and stops inside the bowl.
    const wave = DRIZZLE.amp * Math.sin(t * DRIZZLE.waves * 2 * Math.PI) * Math.sin(t * Math.PI);
    const x = BOWL.cx + along * ux - wave * uy;
    const y = BOWL.cy + along * uy + wave * ux;
    pts.push(`${i === 0 ? "M" : "L"}${fmt(x)} ${fmt(y)}`);
  }
  return pts.join("");
}

/** Where a dollop pools: the center, nudged aside when the other sauce already pools there. */
export function dollopCenter(index: number, bothDollops: boolean): Point {
  if (!bothDollops) return { x: BOWL.cx, y: BOWL.cy };
  const shift = index === 0 ? -55 : 55;
  return { x: BOWL.cx + shift, y: BOWL.cy + shift * 0.6 };
}

/** A soft, seeded blob: a circle with gentle lobes, smoothed through its edge midpoints. */
export function dollopPath(index: number, bothDollops: boolean): string {
  const c = dollopCenter(index, bothDollops);
  const rnd = mulberry32(seedFrom("dollop", String(index)));
  const n = 9;
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * 2 * Math.PI;
    const r = DOLLOP_R * (0.86 + rnd() * 0.28);
    return { x: c.x + r * Math.sin(t), y: c.y - r * Math.cos(t) };
  });
  const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const first = pts[0] ?? c;
  const last = pts[n - 1] ?? c;
  const start = mid(last, first);
  let d = `M${fmt(start.x)} ${fmt(start.y)}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i] ?? c;
    const m = mid(p, pts[(i + 1) % n] ?? c);
    d += `Q${fmt(p.x)} ${fmt(p.y)} ${fmt(m.x)} ${fmt(m.y)}`;
  }
  return `${d}Z`;
}

/** The edge stroke's color: the mix darkened, so the sauce reads as a raised, glossy line. */
export function sauceEdge(hex: string, k = 0.72): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m?.[1]) return hex;
  const v = parseInt(m[1], 16);
  const ch = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => Math.round(c * k));
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** Three faint steam wisps over the bowl: path and stroke width. */
export const STEAM_WISPS: readonly { d: string; width: number }[] = [
  { d: "M430 330c-24 -40 24 -70 0 -110s24 -70 0 -100", width: 10 },
  { d: "M500 310c-24 -40 24 -70 0 -110s24 -70 0 -100", width: 12 },
  { d: "M570 330c-24 -40 24 -70 0 -110s24 -70 0 -100", width: 10 },
];
