// Pure bowl geometry in the C6 viewBox (0 0 1000 1000), shared by the live bowl's JSX layers
// (layers.tsx, sauce.tsx) and the export render's SVG string (export/svg.ts). No JSX, so Node renders
// (T37) and the export can use it without React.
import type { Portion } from "../contracts/domain.ts";
import { mulberry32, seedFrom } from "../lib/rng.ts";
import { COLOR } from "../styles/tokens.ts";
import { pileScale } from "./placement.ts";
import {
  BOWL,
  CAMERA,
  MOTION_UNIT,
  RING,
  type FloorHalf,
  type ManifestEntry,
  type Spot,
} from "./types.ts";

export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

/** Two decimals: short attributes, and the error is far below a device pixel. */
export const fmt = (n: number): string => String(Math.round(n * 100) / 100);

/** A point on the food's surface: its distance from the ring's center, foreshortened by the camera. */
export function projectY(y: number): number {
  return RING.cy + (y - RING.cy) * CAMERA.tilt;
}

/**
 * The food's surface: the inner rim's ellipse, smaller and lower, so the inside of the bowl's back
 * wall shows above it. Its front edge falls behind the front lip, where the food clip ends it.
 */
const FOOD = {
  cx: BOWL.cx,
  cy: BOWL.rim.cy + 0.1 * BOWL.rim.ry,
  rx: 0.93 * BOWL.rim.rx,
  ry: 0.93 * BOWL.rim.ry,
} as const;

/** The box a kit's `base` image fills. The art pipeline cuts the food's surface to match it. */
export const SURFACE_BOX: Box = {
  x: FOOD.cx - FOOD.rx,
  y: FOOD.cy - FOOD.ry,
  w: 2 * FOOD.rx,
  h: 2 * FOOD.ry,
};

/** The food's surface under one base: all of it, or its left or right half. */
export function floorPath(half: FloorHalf): string {
  const { cx, cy, rx, ry } = FOOD;
  const arc = (sweep: 0 | 1, y: number) =>
    `A${fmt(rx)} ${fmt(ry)} 0 0 ${String(sweep)} ${fmt(cx)} ${fmt(y)}`;
  const top = `M${fmt(cx)} ${fmt(cy - ry)}`;
  if (half === "full") return `${top}${arc(1, cy + ry)}${arc(1, cy - ry)}Z`;
  return `${top}${arc(half === "right" ? 1 : 0, cy + ry)}Z`;
}

/**
 * The clip every food layer shares: open above the rim's widest line, and the inner rim's ellipse
 * below it. It puts the bowl's front lip in front of the food without a second bowl image.
 */
export function foodClipPath(): string {
  const { size, cx } = BOWL;
  const { cy, rx, ry } = BOWL.rim;
  return `M0 0H${fmt(size)}V${fmt(cy)}H${fmt(cx + rx)}A${fmt(rx)} ${fmt(ry)} 0 0 1 ${fmt(cx - rx)} ${fmt(cy)}H0Z`;
}

/** Where the bowl's image goes: its foot stands on the foot line. A placeholder has no such image. */
export function bowlImage(art: ManifestEntry): { src: string; box: Box } | null {
  if (art.placeholder) return null;
  const { x, w, foot } = BOWL.image;
  const h = (w * art.hero.h) / Math.max(1, art.hero.w);
  return { src: art.hero.src, box: { x, y: foot - h, w, h } };
}

/**
 * The bowl drawn in vector at this camera, for a placeholder: its photo is seen from straight above,
 * so it cannot stand in for a deep bowl. The outside wall and foot, the rim, then the inside.
 */
export const VECTOR_BOWL = {
  body: "M75 420C80 620 210 770 335 820C335 850 330 872 340 880C400 907 600 907 660 880C670 872 665 850 665 820C790 770 920 620 925 420Z",
  rim: { cx: BOWL.cx, cy: BOWL.rim.cy, rx: 425, ry: 236 },
  inside: { cx: BOWL.cx, cy: BOWL.rim.cy, rx: BOWL.rim.rx, ry: BOWL.rim.ry },
  line: 5,
} as const;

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
    ? { x1: BOWL.cx - SEAM / 2, x2: BOWL.cx + SEAM / 2 }
    : { x1: BOWL.cx + SEAM / 2, x2: BOWL.cx - SEAM / 2 };
}

/**
 * How a base is drawn: a kit's base image is the food's surface alone, already in shape; a
 * placeholder hero is a full photo, so it is cropped (`crop`) to the surface.
 */
export function baseImage(art: ManifestEntry): { src: string; box: Box; crop: boolean } {
  return { src: (art.base ?? art.hero).src, box: SURFACE_BOX, crop: !art.base };
}

/** Which base a spot rests on. A spot right on the seam counts as the right one's. */
export function baseUnder(spot: Spot, baseCount: 1 | 2): FloorHalf {
  if (baseCount === 1) return "full";
  return spot.x < BOWL.cx ? "left" : "right";
}

/** The base under a spot out of the bowl's bases, or undefined for a bowl without one. */
export function baseArtUnder<T>(spot: Spot, bases: readonly T[]): T | undefined {
  if (bases.length < 2) return bases[0];
  return bases[baseUnder(spot, 2) === "left" ? 0 : 1];
}

const CONTACT_OPACITY: Readonly<Record<Portion, number>> = {
  light: 0.26,
  regular: 0.34,
  extra: 0.42,
};

/** Every shadow's paint: the art line's warm brown, so it reads as shade on rice, not a grey smudge. */
export const CONTACT_SHADOW_FILL = COLOR.artLine;
export const TABLE_SHADOW_OPACITY = 0.22;

/**
 * The flat shadow under a portion `size` wide, from its resting point: down to the lower right, the
 * light being upper left, and lying on the food, so it is foreshortened like the ring.
 */
export function restShadow(size: number): { cx: number; cy: number; rx: number; ry: number } {
  return { cx: size * 0.03, cy: size * -0.16, rx: size * 0.38, ry: size * 0.16 };
}

/** The shadow darkens from Light to Extra, so the portion reads from the bowl alone. */
export function contactOpacity(portion: Portion): number {
  return CONTACT_OPACITY[portion];
}

/** A placeholder hero has no shape of its own, so it is cropped to an oval mound this shape. */
export const MOUND = { w: 4, h: 3 } as const;

/**
 * An image's box on a spot `size` wide, from the resting point: centered on it and standing on it, so
 * the Portion scale never lifts it off the food. A tall image is shrunk whole to the height cap.
 */
export function portionBox(img: { w: number; h: number }, size: number): Box {
  const aspect = img.h / Math.max(1, img.w);
  const h = size * Math.min(aspect, CAMERA.maxAspect);
  const w = h / aspect;
  return { x: -w / 2, y: -h, w, h };
}

/** A topping's image and its box in the portion's own frame; `oval` for a cropped placeholder. */
export function portionImage(
  art: ManifestEntry,
  size: number,
): { src: string; box: Box; oval: boolean } {
  if (art.portion) {
    return { src: art.portion.src, box: portionBox(art.portion, size), oval: false };
  }
  return { src: art.hero.src, box: portionBox(MOUND, size), oval: true };
}

/** The ellipse that fits a portion's box: the placeholder's crop and the slow-image fallback. */
export function ovalOf(box: Box): { cx: number; cy: number; rx: number; ry: number } {
  return { cx: box.x + box.w / 2, cy: box.y + box.h / 2, rx: box.w / 2, ry: box.h / 2 };
}

/** The smallest tap target, in viewBox units: 44 px on the picked bowl of a 375 by 812 phone. */
const HIT_MIN = 250;

/** The rounded box a portion is tapped and outlined by: its image box, never smaller than a finger. */
export function hitBox(img: { w: number; h: number }, size: number): Box {
  const box = portionBox(img, size);
  const w = Math.max(box.w, HIT_MIN);
  // Grows upward only: below the resting line it would run under the bowl's front lip.
  const h = Math.max(box.h, HIT_MIN);
  return { x: -w / 2, y: -h, w, h };
}

/**
 * The hit box of a portion with another one resting behind it: only a finger tall, however tall the
 * food, so it cannot cover the one behind. The outline still fits the whole portion.
 */
export function crowdedHitBox(box: Box): Box {
  return { ...box, y: -HIT_MIN, h: HIT_MIN };
}

/** The corner radius of the hit box. */
export const HIT_RADIUS = 48;

/**
 * The strip's top edge, as shares of the foot's width: uneven, like grains pushed up against it. The
 * ends lie just below the resting line, by what a tilted portion's foot dips there.
 */
const STRIP_TOP = [
  [-0.4, 0.015],
  [-0.3, -0.045],
  [-0.23, -0.075],
  [-0.15, -0.04],
  [-0.07, -0.065],
  [0.02, -0.035],
  [0.1, -0.06],
  [0.18, -0.04],
  [0.25, -0.08],
  [0.31, -0.05],
  [0.4, 0.015],
] as const;
/** The strip's lower edge in the middle. */
const STRIP_FOOT = 0.04;

/**
 * The strip of food in front of a foot `size` wide, around the resting point: a low mound with an
 * uneven top edge. Filled with the base, it sets the portion into the food instead of on it. Its lower
 * edge never rises above the resting line, or food beside the middle would show again below it.
 */
export function frontStrip(size: number): string {
  const p = (x: number, y: number) => `${fmt(x * size)} ${fmt(y * size)}`;
  // Smoothed through the midpoints, so the bumps are round.
  const top = STRIP_TOP.slice(1, -1).map(([x, y], i) => {
    const [nx, ny] = STRIP_TOP[i + 2] ?? [x, y];
    return `Q${p(x, y)} ${p((x + nx) / 2, (y + ny) / 2)}`;
  });
  return `M${p(...STRIP_TOP[0])}${top.join("")}L${p(...STRIP_TOP[10])}Q${p(0.28, STRIP_FOOT)} ${p(0, STRIP_FOOT)}T${p(...STRIP_TOP[0])}Z`;
}

/**
 * The bases the front strip of a foot `size` wide shows: the one under the spot, or left then right
 * when the strip reaches into the seam between two. Each is then masked to its half as the base itself
 * is: were the left one whole, its smoothed edge would show as a hairline under the right one.
 */
export function frontBases<T>(spot: Spot, size: number, bases: readonly T[]): readonly T[] {
  const reach = STRIP_TOP[10][0] * size + SEAM / 2;
  if (bases.length > 1 && Math.abs(spot.x - BOWL.cx) < reach) return bases.slice(0, 2);
  const under = baseArtUnder(spot, bases);
  return under === undefined ? [] : [under];
}

/** The spot's position: the outer group a reflow moves. Matches GSAP's x and y. */
export function spotTransform(spot: Spot): string {
  return `translate(${fmt(spot.x)} ${fmt(spot.y)})`;
}

/**
 * Undoes `spotTransform`: back to the bowl's own coordinates, where the seam's mask is laid out. The
 * video's canvas drawer reads that mask in those coordinates too (share/video/draw.ts).
 */
export function bowlTransform(spot: Spot): string {
  return `translate(${fmt(-spot.x)} ${fmt(-spot.y)})`;
}

/** The portion's tilt and Portion scale around its resting point; a reflow or a portion change tweens it. */
export function poseTransform(rot: number, scale: number): string {
  return `rotate(${fmt(rot)}) scale(${fmt(scale)})`;
}

/** The filtered badge sits high on the portion's outer side, which no portion in front covers. */
export function badgePoint(spot: Spot, art: ManifestEntry, portion: Portion): Point {
  const { box } = portionImage(art, spot.size * pileScale(portion));
  return { x: (spot.x < BOWL.cx ? -1 : 1) * box.w * 0.25, y: box.y + box.h * 0.2 };
}

// Sauce geometry (brand guide section 6, Saucing the bowl): one squeeze-bottle wave in a single
// pass, level across the middle of the bowl. A stand-in until sauce gets its own design: the old wave
// and dollop, laid on the surface through projectY. Drawn in the guide's 200-unit bowl, then mapped
// to the C6 viewBox with MOTION_UNIT. Upright strokes, about three and a half waves, long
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
  return {
    x: RING.cx + (g.x - 100) * MOTION_UNIT,
    y: projectY(RING.cy + (g.y - 100) * MOTION_UNIT),
  };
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
  return WAVE.bead * MOTION_UNIT * (index % 2 === 1 ? SECOND.width : 1);
}

/** The guide's painted offsets, in viewBox units: the light band and the contact shadow. */
export const DRIZZLE_PAINT = {
  light: { x: -0.9 * MOTION_UNIT, y: -1.1 * MOTION_UNIT },
  contact: { x: 0.4 * MOTION_UNIT, y: 1.1 * MOTION_UNIT },
  outline: 0.45 * MOTION_UNIT,
  stainDilate: 0.8 * MOTION_UNIT,
  stainBlur: 1.3 * MOTION_UNIT,
  contactBlur: 0.6 * MOTION_UNIT,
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
  nozzle: `M0 0L${fmt(-9 * MOTION_UNIT)} ${fmt(-3 * MOTION_UNIT)}L${fmt(-9 * MOTION_UNIT)} ${fmt(3 * MOTION_UNIT)}Z`,
  body: {
    x: -34 * MOTION_UNIT,
    y: -8 * MOTION_UNIT,
    w: 26 * MOTION_UNIT,
    h: 16 * MOTION_UNIT,
    r: 5 * MOTION_UNIT,
  },
} as const;

export const DOLLOP_R = 82;

/** The dollop's shine, up and left of its center. */
export function dollopGloss(index: number, bothDollops: boolean) {
  const c = dollopCenter(index, bothDollops);
  return {
    cx: c.x - 14,
    cy: c.y - 18 * CAMERA.tilt,
    rx: DOLLOP_R * 0.6,
    ry: DOLLOP_R * 0.45 * CAMERA.tilt,
  };
}

/** Where a dollop pools: the center, nudged aside when the other sauce already pools there. */
export function dollopCenter(index: number, bothDollops: boolean): Point {
  if (!bothDollops) return { x: RING.cx, y: RING.cy };
  const shift = index === 0 ? -55 : 55;
  return { x: RING.cx + shift, y: projectY(RING.cy + shift * 0.6) };
}

/** A soft, seeded blob: a circle with gentle lobes, smoothed through its edge midpoints. */
export function dollopPath(index: number, bothDollops: boolean): string {
  const c = dollopCenter(index, bothDollops);
  const rnd = mulberry32(seedFrom("dollop", String(index)));
  const n = 9;
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * 2 * Math.PI;
    const r = DOLLOP_R * (0.86 + rnd() * 0.28);
    return { x: c.x + r * Math.sin(t), y: c.y - r * Math.cos(t) * CAMERA.tilt };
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

/** Three faint steam wisps rising from the back of the food: path and stroke width. */
export const STEAM_WISPS: readonly { d: string; width: number }[] = [
  { d: "M430 262c-24 -40 24 -70 0 -110s24 -70 0 -100", width: 10 },
  { d: "M500 246c-24 -40 24 -70 0 -110s24 -70 0 -100", width: 12 },
  { d: "M570 262c-24 -40 24 -70 0 -110s24 -70 0 -100", width: 10 },
];
