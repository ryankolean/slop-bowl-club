// The bowl's photo layers (spec, Bowl composition and Ingredient art; F04 "Bowl layers"): linen
// surface, bowl photo, base floor, wedge piles and the pieces drawn from one atlas per ingredient.
// Geometry is in the C6 viewBox (0 0 1000 1000). Pure SVG: interaction and motion live in
// src/components/Bowl, so the export render (T35) can reuse the same geometry.
import type { Portion } from "../contracts/domain.ts";
import { COLOR } from "../styles/tokens.ts";
import { pileScale } from "./placement.ts";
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

export function polarXY(theta: number, r: number): Point {
  return { x: BOWL.cx + r * Math.sin(theta), y: BOWL.cy - r * Math.cos(theta) };
}

const f = (n: number): string => String(Math.round(n * 100) / 100);

function circlePath(r: number, sweep: 0 | 1): string {
  const { cx, cy } = BOWL;
  return `M${f(cx)} ${f(cy - r)}A${f(r)} ${f(r)} 0 1 ${sweep} ${f(cx)} ${f(cy + r)}A${f(r)} ${f(r)} 0 1 ${sweep} ${f(cx)} ${f(cy - r)}Z`;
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
    `M${f(o0.x)} ${f(o0.y)}`,
    `A${f(w.r1)} ${f(w.r1)} 0 ${large} 1 ${f(o1.x)} ${f(o1.y)}`,
    `L${f(i1.x)} ${f(i1.y)}`,
    `A${f(w.r0)} ${f(w.r0)} 0 ${large} 0 ${f(i0.x)} ${f(i0.y)}`,
    "Z",
  ].join("");
}

/** The floor area for one base: the whole floor, or the left or right half. */
export function floorPath(half: FloorHalf): string {
  const { cx, cy, floor: r } = BOWL;
  if (half === "full") return circlePath(r, 1);
  const sweep = half === "right" ? 1 : 0;
  return `M${f(cx)} ${f(cy - r)}A${f(r)} ${f(r)} 0 0 ${sweep} ${f(cx)} ${f(cy + r)}Z`;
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

type Box = { x: number; y: number; w: number; h: number };

function wedgeBox(w: Wedge): Box {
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

const FLOOR_BOX: Box = {
  x: BOWL.cx - BOWL.floor,
  y: BOWL.cy - BOWL.floor,
  w: 2 * BOWL.floor,
  h: 2 * BOWL.floor,
};

/** Scale by `s` around `c`, written so it equals GSAP's matrix for `scale` with that svgOrigin. */
export function scaleAround(c: Point, s: number): string {
  return `matrix(${f(s)} 0 0 ${f(s)} ${f(c.x * (1 - s))} ${f(c.y * (1 - s))})`;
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

/** One `<symbol>` with one `<image>` per atlas frame. Goes inside `<defs>`. */
export function PieceSymbols({ prefix, art }: { prefix: string; art: ManifestEntry }) {
  const pieces = art.pieces;
  if (!pieces) return null;
  return pieces.frames.map(([x, y, w, h], i) => (
    <symbol key={i} id={frameId(prefix, art.id, i)} viewBox={`${f(x)} ${f(y)} ${f(w)} ${f(h)}`}>
      <image href={pieces.atlas.src} width={pieces.atlas.w} height={pieces.atlas.h} />
    </symbol>
  ));
}

/** A piece's `<use>` size: PIECE_BASE x scale on the frame's long edge. */
export function pieceSize(frame: readonly [number, number, number, number], scale: number) {
  const long = PIECE_BASE * scale;
  const [, , w, h] = frame;
  return w >= h ? { w: long, h: (long * h) / w } : { w: (long * w) / h, h: long };
}

/** Matches GSAP's matrix for x, y and rotation with svgOrigin "0 0", so a reflow can tween it. */
export function pieceTransform(p: PiecePlacement): string {
  return `translate(${f(p.x)} ${f(p.y)}) rotate(${f(p.rot)})`;
}

export function Pieces({
  prefix,
  art,
  placements,
}: {
  prefix: string;
  art: ManifestEntry;
  placements: PiecePlacement[];
}) {
  const frames = art.pieces?.frames;
  if (!frames) return null;
  return placements.map((p, i) => {
    const frame = frames[p.frame];
    if (!frame) return null;
    const size = pieceSize(frame, p.scale);
    return (
      <use
        key={i}
        href={`#${frameId(prefix, art.id, p.frame)}`}
        x={f(-size.w / 2)}
        y={f(-size.h / 2)}
        width={f(size.w)}
        height={f(size.h)}
        transform={pieceTransform(p)}
        data-part="piece"
      />
    );
  });
}

/** The scaled pile: the shared soft shadow, then the photo clipped to the area. */
function Pile(p: {
  clipId: string;
  d: string;
  box: Box;
  center: Point;
  portion: Portion;
  art: ManifestEntry;
}) {
  const shadow = PILE_SHADOW[p.portion];
  return (
    <g data-part="pile-scale" transform={scaleAround(p.center, pileScale(p.portion))}>
      <path
        d={p.d}
        fillRule="evenodd"
        fill={COLOR.ink}
        opacity={shadow.opacity}
        transform={`translate(${f(shadow.dx)} ${f(shadow.dy)})`}
        data-part="shadow"
      />
      <image
        href={pileImage(p.art).src}
        x={f(p.box.x)}
        y={f(p.box.y)}
        width={f(p.box.w)}
        height={f(p.box.h)}
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${p.clipId})`}
        data-part="pile-image"
      />
    </g>
  );
}

export function wedgeClip(id: string, w: Wedge) {
  return (
    <clipPath id={id} clipPathUnits="userSpaceOnUse">
      <path d={wedgePath(w)} clipRule="evenodd" />
    </clipPath>
  );
}

export function floorClip(id: string, half: FloorHalf) {
  return (
    <clipPath id={id} clipPathUnits="userSpaceOnUse">
      <path d={floorPath(half)} />
    </clipPath>
  );
}

/** A wedge's pile: an outer group a reflow or portion tween may move, around the scaled pile. */
export function WedgePile(p: {
  clipId: string;
  wedge: Wedge;
  portion: Portion;
  art: ManifestEntry;
}) {
  return (
    <g data-part="pile">
      <Pile
        clipId={p.clipId}
        d={wedgePath(p.wedge)}
        box={wedgeBox(p.wedge)}
        center={wedgeCentroid(p.wedge)}
        portion={p.portion}
        art={p.art}
      />
    </g>
  );
}

export function FloorPile(p: {
  clipId: string;
  half: FloorHalf;
  portion: Portion;
  art: ManifestEntry;
}) {
  return (
    <g data-part="pile">
      <Pile
        clipId={p.clipId}
        d={floorPath(p.half)}
        box={FLOOR_BOX}
        center={floorCentroid(p.half)}
        portion={p.portion}
        art={p.art}
      />
    </g>
  );
}

/** Layer 1: the linen the bowl sits on. */
export function Surface({ art }: { art: ManifestEntry }) {
  return (
    <g data-layer="surface">
      <image
        href={art.hero.src}
        x="0"
        y="0"
        width={BOWL.size}
        height={BOWL.size}
        preserveAspectRatio="xMidYMid slice"
      />
    </g>
  );
}

/** Layer 2: the bowl photo, clipped round, over its shadow on the table. */
export function BowlPhoto({ art, clipId }: { art: ManifestEntry; clipId: string }) {
  const { cx, cy, rim } = BOWL;
  return (
    <g data-layer="bowl">
      <defs>
        <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
          <circle cx={cx} cy={cy} r={rim} />
        </clipPath>
      </defs>
      <circle cx={cx + 8} cy={cy + 14} r={rim} fill={COLOR.ink} opacity={0.18} />
      <image
        href={art.hero.src}
        x={cx - rim}
        y={cy - rim}
        width={2 * rim}
        height={2 * rim}
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${clipId})`}
      />
    </g>
  );
}

/** Layer 7: three faint steam wisps over the bowl. Static here; T25 runs the idle loop. */
export function Steam() {
  return (
    <g
      data-layer="steam"
      pointerEvents="none"
      fill="none"
      stroke={COLOR.card}
      strokeLinecap="round"
      opacity={0.35}
      aria-hidden="true"
    >
      <path d="M430 330c-24 -40 24 -70 0 -110s24 -70 0 -100" strokeWidth={10} />
      <path d="M500 310c-24 -40 24 -70 0 -110s24 -70 0 -100" strokeWidth={12} />
      <path d="M570 330c-24 -40 24 -70 0 -110s24 -70 0 -100" strokeWidth={10} />
    </g>
  );
}
