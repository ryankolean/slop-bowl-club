// The bowl's art layers (spec, Bowl composition and Ingredient art; brand guide section 7,
// Plating): linen surface, bowl, the base filling it and one portion per topping in its spot on
// the ring. Geometry is in the C6 viewBox (0 0 1000 1000). Pure SVG: interaction and motion live
// in src/components/Bowl, so the export render (T35) can reuse the same geometry.
import type { Portion } from "../contracts/domain.ts";
import { COLOR } from "../styles/tokens.ts";
import {
  CONTACT_SHADOW_FILL,
  LINEN_FADE,
  STEAM_WISPS,
  baseImage,
  contactShadow,
  fmt as f,
  floorPath,
  halfMaskPath,
  portionImage,
  portionRadius,
  poseTransform,
  seamGradient,
  spotTransform,
} from "./geometry.ts";
import { pileScale } from "./placement.ts";
import { BOWL, type FloorHalf, type ManifestEntry, type Spot } from "./types.ts";

// The pure helpers live in geometry.ts so the export render (T35) can use them without JSX; they
// stay exported from here for the live bowl and its tests.
export {
  badgePoint,
  floorCentroid,
  floorPath,
  polarXY,
  portionRadius,
  poseTransform,
  scaleAround,
  spotTransform,
  type Point,
} from "./geometry.ts";

/** How long an image may take before its dominant color stands in (Review Focus 5). */
export const PILE_FALLBACK_MS = 300;

/**
 * A ref for a portion or base `<image>`: when its art fails (404) or has not loaded within
 * PILE_FALLBACK_MS, the fallback shape just before it (hidden until then) shows the kit's dominant
 * color, and hides again once the art loads. Showing a shape that is already drawn, not swapping
 * the image's href, adds no node, paints no new image (a bowl image must never become the LCP
 * element), and never downloads the art twice. A ref with the element's own load and error events
 * keeps the art layer free of React hooks, and nothing here calls `decode()` (T25b counts those).
 * Engines that never load SVG images (jsdom has no `getBBox`) are left alone.
 */
function watchArt(src: string) {
  return (el: SVGImageElement | null) => {
    if (!el || el.dataset["watched"] === src || typeof el.getBBox !== "function") return;
    el.dataset["watched"] = src;
    const fallback = el.previousElementSibling;
    const current = () => el.dataset["watched"] === src;
    let loaded = false;
    const restore = () => {
      if (el.dataset["fallback"] !== "true") return;
      delete el.dataset["fallback"];
      fallback?.setAttribute("opacity", "0");
    };
    // A new image on the same element starts clean: the old one's color no longer applies.
    restore();
    const show = () => {
      if (!current() || loaded || !fallback || el.dataset["fallback"] === "true") return;
      el.dataset["fallback"] = "true";
      fallback.setAttribute("opacity", "1");
    };
    const timer = setTimeout(show, PILE_FALLBACK_MS);
    el.addEventListener("load", () => {
      if (!current()) return;
      loaded = true;
      clearTimeout(timer);
      restore();
    });
    el.addEventListener("error", () => {
      if (!current()) return;
      clearTimeout(timer);
      show();
    });
  };
}

/** A drawn SVG element, typed without importing React (src/art stays framework free). */
type Drawn = ReturnType<typeof Surface>;

/**
 * One topping (brand guide section 7, Plating): `spot` (a reflow moves it) > `lift` > `portion`
 * (the contact shadow first, unturned so the light stays upper left; it enters and leaves with
 * the portion) (the entrance moves it, unturned,
 * so "lowered from above" is screen up) > `pose` (the turn and the Portion scale; a reflow or a
 * portion change tweens it) > the fallback, the image and the outline. `children` go in the spot,
 * above the shadow: the filter badge.
 */
export function Topping(p: {
  clipId: string;
  spot: Spot;
  portion: Portion;
  art: ManifestEntry;
  outlineClass?: string | undefined;
  children?: Drawn | false | null | undefined;
}) {
  const img = portionImage(p.art, p.spot.size);
  const r = portionRadius(p.spot.size);
  const sh = contactShadow(p.spot.size, p.portion);
  return (
    <g data-part="spot" transform={spotTransform(p.spot)}>
      <g data-part="lift">
        <g data-part="portion">
          <ellipse
            cx={f(sh.cx)}
            cy={f(sh.cy)}
            rx={f(sh.rx)}
            ry={f(sh.ry)}
            fill={CONTACT_SHADOW_FILL}
            opacity={sh.opacity}
            data-part="shadow"
          />
          <g data-part="pose" transform={poseTransform(p.spot.rot, pileScale(p.portion))}>
            {img.round !== null && (
              <clipPath id={p.clipId} clipPathUnits="userSpaceOnUse">
                <circle r={f(img.round)} />
              </clipPath>
            )}
            <circle r={f(r)} fill={p.art.dominant} opacity={0} data-part="fallback" />
            <image
              ref={watchArt(img.src)}
              href={img.src}
              x={f(img.box.x)}
              y={f(img.box.y)}
              width={f(img.box.w)}
              height={f(img.box.h)}
              preserveAspectRatio={img.round !== null ? "xMidYMid slice" : "xMidYMid meet"}
              clipPath={img.round !== null ? `url(#${p.clipId})` : undefined}
              data-part="portion-image"
            />
            {p.outlineClass !== undefined && (
              <circle r={f(r)} className={p.outlineClass} data-part="outline" />
            )}
          </g>
        </g>
      </g>
      {p.children}
    </g>
  );
}

/**
 * One base: a kit's base-in-bowl image fills the bowl; with two bases each is masked to its half
 * (first pick on the left) with a soft seam. A placeholder hero is cropped into the floor.
 */
export function Base(p: { clipId: string; half: FloorHalf; art: ManifestEntry }) {
  const img = baseImage(p.art);
  const half = p.half;
  const masked = img.inBowl && half !== "full";
  const clipped = !img.inBowl;
  const g = half !== "full" ? seamGradient(half) : null;
  return (
    <g data-part="base">
      {masked && g && (
        <mask
          id={p.clipId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={BOWL.size}
          height={BOWL.size}
        >
          <linearGradient
            id={`${p.clipId}-seam`}
            gradientUnits="userSpaceOnUse"
            x1={f(g.x1)}
            y1="0"
            x2={f(g.x2)}
            y2="0"
          >
            <stop offset="0" stopColor="white" />
            <stop offset="1" stopColor="black" />
          </linearGradient>
          <path d={halfMaskPath(half)} fill={`url(#${p.clipId}-seam)`} />
        </mask>
      )}
      {clipped && (
        <clipPath id={p.clipId} clipPathUnits="userSpaceOnUse">
          <path d={floorPath(half)} />
        </clipPath>
      )}
      <path d={floorPath(half)} fill={p.art.dominant} opacity={0} data-part="fallback" />
      <image
        ref={watchArt(img.src)}
        href={img.src}
        x={f(img.box.x)}
        y={f(img.box.y)}
        width={f(img.box.w)}
        height={f(img.box.h)}
        preserveAspectRatio={img.inBowl ? "xMidYMid meet" : "xMidYMid slice"}
        clipPath={clipped ? `url(#${p.clipId})` : undefined}
        mask={masked ? `url(#${p.clipId})` : undefined}
        data-part="base-image"
      />
    </g>
  );
}

/** Layer 1: the linen the bowl sits on, faded at its edges into the page. */
export function Surface({ art, maskId }: { art: ManifestEntry; maskId: string }) {
  return (
    <g data-layer="surface">
      <defs>
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={BOWL.size}
          height={BOWL.size}
        >
          <radialGradient id={`${maskId}-fade`}>
            <stop offset={LINEN_FADE.opaque} stopColor="white" />
            <stop offset="1" stopColor="black" />
          </radialGradient>
          <rect width={BOWL.size} height={BOWL.size} fill={`url(#${maskId}-fade)`} />
        </mask>
      </defs>
      <image
        mask={`url(#${maskId})`}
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
