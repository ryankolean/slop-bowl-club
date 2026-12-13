// Pure bowl geometry in the C6 viewBox (0 0 1000 1000), shared by the live bowl's JSX layers
// (layers.tsx, sauce.tsx) and the export render's SVG string (export/svg.ts). No JSX, so Node renders
// (T37) and the export can use it without React.
import type { Portion } from "../contracts/domain.ts";
import { mulberry32, seedFrom } from "../lib/rng.ts";
import { COLOR } from "../styles/tokens.ts";
import { pileScale } from "./placement.ts";
import { BOWL, RING, type FloorHalf, type ManifestEntry, type Spot } from "./types.ts";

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

const CONTACT_OPACITY: Readonly<Record<Portion, number>> = {
  light: 0.15,
  regular: 0.2,
  extra: 0.26,
};

/** The contact shadow's paint: the warm ink, so it reads as shade on rice, not a grey smudge. */
export const CONTACT_SHADOW_FILL = COLOR.ink2;

/**
 * A portion's tight contact shadow (brand guide section 7, Plating: tucked into the rice), in the
 * spot's unturned frame so the light stays upper left whatever the portion's turn. It grows with the
 * Portion scale and darkens from Light to Extra, so the portion reads from the bowl alone. No blur:
 * a filter would cost a repaint on every moving frame.
 */
export function contactShadow(
  size: number,
  portion: Portion,
): { cx: number; cy: number; rx: number; ry: number; opacity: number } {
  const s = size * pileScale(portion);
  return { cx: s / 24, cy: s / 16, rx: s / 3, ry: s / 4, opacity: CONTACT_OPACITY[portion] };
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

// Sauce geometry (brand guide section 6, Saucing the bowl): one squeeze-bottle wave in a single
// pass, level across the middle of the bowl. Drawn in the guide's 200-unit bowl, then mapped to the
// C6 viewBox with RING.unit, like the plating. Upright strokes, about three and a half waves, long
// round turns, a slight forward lean. Sauce 2 is thinner, with shorter waves, offset half a wave
// to the right and a little lower, so the two lines weave as a pair.
const WAVE = {
  x0: 40,
  x1: 160,
  cy: 96,
  amp: 21,
  waves: 3.5,
  // How long each stroke lingers upright before its round turn (0 is a plain sine).
  upright: 0.25,
  // Forward lean: x shifts against y, so the strokes tip to the right.
  lean: 0.12,
  bead: 4.6,
  points: 160,
} as const;
const SECOND = { width: 0.75, amp: 0.8, dx: 6, dy: 6 } as const;
/** Shines along the bead, each a short stroke offset up and left (the light). */
const SHINES = 7;

function guideToBowl(g: Point): Point {
  return { x: BOWL.cx + (g.x - 100) * RING.unit, y: BOWL.cy + (g.y - 100) * RING.unit };
}

/** The wave's center line in viewBox units: what the bottle tip rides and the reveal follows. */
export function drizzleLine(index: number): Point[] {
  const second = index % 2 === 1;
  const amp = WAVE.amp * (second ? SECOND.amp : 1);
  const dx = second ? SECOND.dx : 0;
  const dy = second ? SECOND.dy : 0;
  const span = WAVE.x1 - WAVE.x0;
  const perWave = span / WAVE.waves;
  return Array.from({ length: WAVE.points + 1 }, (_, i) => {
    const t = i / WAVE.points;
    const ph = t * WAVE.waves * 2 * Math.PI;
    const y = -Math.cos(ph) * amp * (0.85 + 0.15 * Math.sin(Math.PI * t));
    const x = WAVE.x0 + span * t - ((WAVE.upright * perWave) / (4 * Math.PI)) * Math.sin(2 * ph);
    return guideToBowl({ x: x - WAVE.lean * y + dx, y: WAVE.cy + y + dy });
  });
}

const polyline = (pts: Point[]) =>
  pts.map((p, i) => `${i === 0 ? "M" : "L"}${fmt(p.x)} ${fmt(p.y)}`).join("");

export function drizzlePath(index: number): string {
  return polyline(drizzleLine(index));
}

/** The bead's width in viewBox units. */
export function drizzleBead(index: number): number {
  return WAVE.bead * RING.unit * (index % 2 === 1 ? SECOND.width : 1);
}

/** The guide's painted offsets, in viewBox units: the light band and the contact shadow. */
export const DRIZZLE_PAINT = {
  light: { x: -0.9 * RING.unit, y: -1.1 * RING.unit },
  contact: { x: 0.4 * RING.unit, y: 1.1 * RING.unit },
  outline: 0.45 * RING.unit,
  stainDilate: 0.8 * RING.unit,
  stainBlur: 1.3 * RING.unit,
  contactBlur: 0.6 * RING.unit,
} as const;

/** Short shine strokes spread along the bead, moved toward the light. */
export function drizzleShines(index: number): string[] {
  const pts = drizzleLine(index);
  const w = drizzleBead(index);
  const n = pts.length - 1;
  const half = Math.round(n / 40);
  return Array.from({ length: SHINES }, (_, k) => {
    const c = Math.round(((k + 0.5) / SHINES) * n);
    const seg = pts.slice(Math.max(0, c - half), Math.min(n, c + half) + 1);
    return polyline(seg.map((p) => ({ x: p.x - w * 0.2, y: p.y - w * 0.24 })));
  });
}

/** The painted wave's colors from the live mix: the hard lower-right band and the fine line. */
export function drizzleInks(color: string): { band: string; line: string } {
  return { band: sauceEdge(color, 0.8), line: sauceEdge(color, 0.45) };
}

/**
 * The squeeze bottle's tip, drawn in its own frame with the nozzle at the origin, leaning back 25
 * degrees the way the guide holds it. Only the entrance shows it; the static bowl keeps it hidden.
 */
export const BOTTLE_TIP = {
  turn: 25,
  nozzle: `M0 0L${fmt(-9 * RING.unit)} ${fmt(-3 * RING.unit)}L${fmt(-9 * RING.unit)} ${fmt(3 * RING.unit)}Z`,
  body: {
    x: -34 * RING.unit,
    y: -8 * RING.unit,
    w: 26 * RING.unit,
    h: 16 * RING.unit,
    r: 5 * RING.unit,
  },
} as const;

export const DOLLOP_R = 82;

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

/**
 * The linen fades into the page (brand guide section 7, Plating): a static radial mask, opaque to
 * `opaque` of the half-width, clear at the edge, so no hard square edge shows on the cream page.
 */
export const LINEN_FADE = { opaque: 0.55 } as const;

/** Three faint steam wisps over the bowl: path and stroke width. */
export const STEAM_WISPS: readonly { d: string; width: number }[] = [
  { d: "M430 330c-24 -40 24 -70 0 -110s24 -70 0 -100", width: 10 },
  { d: "M500 310c-24 -40 24 -70 0 -110s24 -70 0 -100", width: 12 },
  { d: "M570 330c-24 -40 24 -70 0 -110s24 -70 0 -100", width: 10 },
];
