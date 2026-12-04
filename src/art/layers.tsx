// The bowl's photo layers (spec, Bowl composition and Ingredient art; F04 "Bowl layers"): linen
// surface, bowl photo, base floor, wedge piles and the pieces drawn from one atlas per ingredient.
// Geometry is in the C6 viewBox (0 0 1000 1000). Pure SVG: interaction and motion live in
// src/components/Bowl, so the export render (T35) can reuse the same geometry.
import type { Portion } from "../contracts/domain.ts";
import { COLOR } from "../styles/tokens.ts";
import {
  FLOOR_BOX,
  PILE_SHADOW,
  STEAM_WISPS,
  fmt as f,
  floorCentroid,
  floorPath,
  frameId,
  pieceSize,
  pieceTransform,
  pileImage,
  scaleAround,
  wedgeBox,
  wedgeCentroid,
  wedgePath,
  type Box,
  type Point,
} from "./geometry.ts";
import { pileScale } from "./placement.ts";
import {
  BOWL,
  type FloorHalf,
  type ManifestEntry,
  type PiecePlacement,
  type Wedge,
} from "./types.ts";

// The pure helpers live in geometry.ts so the export render (T35) can use them without JSX; they
// stay exported from here for the live bowl and its tests.
export {
  PILE_SHADOW,
  floorCentroid,
  floorPath,
  frameId,
  pieceSize,
  pieceTransform,
  pileImage,
  polarXY,
  scaleAround,
  wedgeCentroid,
  wedgeMid,
  wedgePath,
  type Point,
} from "./geometry.ts";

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

/** How long a pile photo may take before its dominant color stands in (Review Focus 5). */
export const PILE_FALLBACK_MS = 300;

/** A 1x1 SVG of one color: as the `<image>` href it fills the clipped area like the photo would. */
export function solidHref(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="${color}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * A ref for the pile `<image>`: when its photo fails (404) or has not loaded within
 * PILE_FALLBACK_MS, the href shows the kit's dominant color, and the photo comes back once it
 * arrives. A ref with the element's own load and error events, not state, so the pile adds no node
 * to the bowl's 150-node budget, the art layer stays free of React hooks, and nothing here calls
 * `decode()` (T25b counts those). Engines that never load SVG images (jsdom has no `getBBox`) are
 * left alone.
 */
function watchPile(src: string, color: string) {
  return (el: SVGImageElement | null) => {
    if (!el || el.dataset["watched"] === src || typeof el.getBBox !== "function") return;
    el.dataset["watched"] = src;
    // A new photo on the same element starts clean: the old one's color no longer applies.
    delete el.dataset["fallback"];
    const current = () => el.dataset["watched"] === src;
    let loaded = false;
    let waiting = false;
    // The photo keeps loading off screen while the color shows, then takes its place.
    const waitForPhoto = () => {
      if (waiting) return;
      waiting = true;
      const probe = new Image();
      probe.onload = () => {
        if (!current() || el.dataset["fallback"] !== "true") return;
        el.setAttribute("href", src);
        delete el.dataset["fallback"];
      };
      probe.src = src;
    };
    const fallback = () => {
      if (!current() || loaded) return;
      el.setAttribute("href", solidHref(color));
      el.dataset["fallback"] = "true";
      waitForPhoto();
    };
    const timer = setTimeout(fallback, PILE_FALLBACK_MS);
    el.addEventListener("load", () => {
      if (el.getAttribute("href") !== src) return;
      loaded = true;
      clearTimeout(timer);
    });
    el.addEventListener("error", () => {
      if (el.getAttribute("href") !== src) return;
      clearTimeout(timer);
      fallback();
    });
  };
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
  const src = pileImage(p.art).src;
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
        ref={watchPile(src, p.art.dominant)}
        href={src}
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
      {STEAM_WISPS.map((w) => (
        <path key={w.d} d={w.d} strokeWidth={w.width} />
      ))}
    </g>
  );
}
