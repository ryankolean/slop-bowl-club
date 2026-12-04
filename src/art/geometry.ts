// Pure bowl geometry in the C6 viewBox (0 0 1000 1000), shared by the live bowl's JSX layers
// (layers.tsx, sauce.tsx) and the export render's SVG string (export/svg.ts). No JSX, so Node renders
// (T37) and the export can use it without React. Moved out of layers.tsx and sauce.tsx unchanged.
import type { Portion } from "../contracts/domain.ts";
import { mulberry32, seedFrom } from "../lib/rng.ts";
import {
  BOWL,
  PIECE_BASE,
  type FloorHalf,
  type ManifestEntry,
  type PiecePlacement,
  type Wedge,
} from "./types.ts";

const TAU = 2 * Math.PI;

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

/** The wedge outline; a single wedge is the whole ring (clip and fill it with even-odd). */
export function wedgePath(w: Wedge): string {
  const span = w.end - w.start;
  if (span >= TAU - 1e-9) return `${circlePath(w.r1, 1)}${circlePath(w.r0, 0)}`;
  const large = span > Math.PI ? 1 : 0;
  const o0 = polarXY(w.start, w.r1);
  const o1 = polarXY(w.end, w.r1);
  const i1 = polarXY(w.end, w.r0);
  const i0 = polarXY(w.start, w.r0);
  return [
    `M${fmt(o0.x)} ${fmt(o0.y)}`,
    `A${fmt(w.r1)} ${fmt(w.r1)} 0 ${large} 1 ${fmt(o1.x)} ${fmt(o1.y)}`,
    `L${fmt(i1.x)} ${fmt(i1.y)}`,
    `A${fmt(w.r0)} ${fmt(w.r0)} 0 ${large} 0 ${fmt(i0.x)} ${fmt(i0.y)}`,
    "Z",
  ].join("");
}

/** The floor area for one base: the whole floor, or the left or right half. */
export function floorPath(half: FloorHalf): string {
  const { cx, cy, floor: r } = BOWL;
  if (half === "full") return circlePath(r, 1);
  const sweep = half === "right" ? 1 : 0;
  return `M${fmt(cx)} ${fmt(cy - r)}A${fmt(r)} ${fmt(r)} 0 0 ${sweep} ${fmt(cx)} ${fmt(cy + r)}Z`;
}

/** The middle of the wedge's angle, in radians. */
export function wedgeMid(w: Wedge): number {
  return (w.start + w.end) / 2;
}

/** The point a pile scales around: the wedge's middle, or the bowl center for a half ring or more. */
export function wedgeCentroid(w: Wedge): Point {
  if (w.end - w.start >= Math.PI) return { x: BOWL.cx, y: BOWL.cy };
  return polarXY(wedgeMid(w), (w.r0 + w.r1) / 2);
}

export function floorCentroid(half: FloorHalf): Point {
  const shift = half === "full" ? 0 : (4 * BOWL.floor) / (3 * Math.PI);
  return { x: BOWL.cx + (half === "left" ? -shift : shift), y: BOWL.cy };
}

export function wedgeBox(w: Wedge): Box {
  const pts: Point[] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = w.start + ((w.end - w.start) * i) / steps;
    pts.push(polarXY(t, w.r1), polarXY(t, w.r0));
  }
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export const FLOOR_BOX: Box = {
  x: BOWL.cx - BOWL.floor,
  y: BOWL.cy - BOWL.floor,
  w: 2 * BOWL.floor,
  h: 2 * BOWL.floor,
};

/** Scale by `s` around `c`, written so it equals GSAP's matrix for `scale` with that svgOrigin. */
export function scaleAround(c: Point, s: number): string {
  return `matrix(${fmt(s)} 0 0 ${fmt(s)} ${fmt(c.x * (1 - s))} ${fmt(c.y * (1 - s))})`;
}

/**
 * A light pile sits small with the base showing around it; Extra heaps past the wedge edge with a
 * deeper shadow (spec: Light / Regular / Extra must be readable from the bowl alone).
 */
export const PILE_SHADOW: Readonly<Record<Portion, { dx: number; dy: number; opacity: number }>> = {
  light: { dx: 4, dy: 7, opacity: 0.16 },
  regular: { dx: 6, dy: 10, opacity: 0.22 },
  extra: { dx: 10, dy: 18, opacity: 0.36 },
};

/** The pile photo: a kit's pile, or the hero while only a placeholder exists. */
export function pileImage(art: ManifestEntry): { src: string } {
  return art.pile ?? art.hero;
}

/** `<symbol>` id for one atlas frame, so every piece is a `<use>` (spike: about 104 rendered nodes). */
export function frameId(prefix: string, itemId: string, frame: number): string {
  return `${prefix}-${itemId}-f${String(frame)}`;
}

/** A piece's `<use>` size: PIECE_BASE x scale on the frame's long edge. */
export function pieceSize(frame: readonly [number, number, number, number], scale: number) {
  const long = PIECE_BASE * scale;
  const [, , w, h] = frame;
  return w >= h ? { w: long, h: (long * h) / w } : { w: (long * w) / h, h: long };
}

/** Matches GSAP's matrix for x, y and rotation with svgOrigin "0 0", so a reflow can tween it. */
export function pieceTransform(p: PiecePlacement): string {
  return `translate(${fmt(p.x)} ${fmt(p.y)}) rotate(${fmt(p.rot)})`;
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
