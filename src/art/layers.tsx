// The bowl's art layers (spec, Bowl composition and Ingredient art; brand guide section 7,
// Plating): the shadow on the table, the bowl, the base filling it and one portion per topping resting
// on its spot. Geometry is in the C6 viewBox (0 0 1000 1000). Pure SVG: interaction and motion live
// in src/components/Bowl, so the export render (T35) can reuse the same geometry.
import type { Portion } from "../contracts/domain.ts";
import { COLOR } from "../styles/tokens.ts";
import {
  CONTACT_SHADOW_FILL,
  HIT_RADIUS,
  STEAM_WISPS,
  TABLE_SHADOW_OPACITY,
  VECTOR_BOWL,
  baseImage,
  bowlImage,
  bowlTransform,
  contactOpacity,
  crowdedHitBox,
  floorPath,
  fmt as f,
  foodClipPath,
  frontBases,
  frontStrip,
  halfMaskPath,
  hitBox,
  ovalOf,
  portionImage,
  poseTransform,
  restShadow,
  seamGradient,
  spotTransform,
} from "./geometry.ts";
import { pileScale } from "./placement.ts";
import { BOWL, type FloorHalf, type ManifestEntry, type Spot } from "./types.ts";

// The pure helpers live in geometry.ts so the export render (T35) can use them without JSX; they
// stay exported from here for the live bowl and its tests.
export {
  badgePoint,
  baseArtUnder,
  floorPath,
  poseTransform,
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
 * React can hold a finished tree back before it puts it on the page and calls the ref, so the load
 * event may already be gone, and an SVG image has no `complete` to ask. When the time is up, an
 * Image that never joins the page asks instead: the browser answers from the art it already has.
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
      el.style.visibility = "";
    };
    // A new image on the same element starts clean: the old one's color no longer applies.
    restore();
    const done = () => {
      if (!current()) return;
      loaded = true;
      clearTimeout(timer);
      restore();
    };
    const show = () => {
      if (!current() || loaded || !fallback || el.dataset["fallback"] === "true") return;
      el.dataset["fallback"] = "true";
      fallback.setAttribute("opacity", "1");
    };
    // The browser's own broken-image icon must not sit on top of the stand-in.
    const fail = () => {
      if (!current() || loaded || !fallback) return;
      clearTimeout(timer);
      show();
      el.style.visibility = "hidden";
    };
    const timer = setTimeout(() => {
      if (!current()) return;
      const held = new Image();
      held.addEventListener("load", done);
      held.addEventListener("error", fail);
      held.src = src;
      if (held.complete && held.naturalWidth > 0) done();
      else show();
    }, PILE_FALLBACK_MS);
    el.addEventListener("load", done);
    el.addEventListener("error", fail);
  };
}

/** A drawn SVG element, typed without importing React (src/art stays framework free). */
type Drawn = ReturnType<typeof Surface>;

/** The mask that keeps one of two bases to its half, with the soft seam. */
function HalfMask({ id, half }: { id: string; half: Exclude<FloorHalf, "full"> }) {
  const g = seamGradient(half);
  return (
    <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width={BOWL.size} height={BOWL.size}>
      <linearGradient
        id={`${id}-seam`}
        gradientUnits="userSpaceOnUse"
        x1={f(g.x1)}
        y1="0"
        x2={f(g.x2)}
        y2="0"
      >
        <stop offset="0" stopColor="white" />
        <stop offset="1" stopColor="black" />
      </linearGradient>
      <path d={halfMaskPath(half)} fill={`url(#${id}-seam)`} />
    </mask>
  );
}

/**
 * One topping: `spot` (a reflow moves it) holds, back to front, the contact shadow, `lift` >
 * `portion` (the entrance moves it, untilted, so "lowered from above" is screen up) > `pose` (the
 * tilt and the Portion scale; a reflow or a portion change tweens it) > the fallback and the image,
 * and the `front` strip of the base under it. The shadow and the strip lie on the food, so they stay
 * put while the portion comes down. `bases` is the art of the bowl's bases: the strip shows the one
 * under it, or both, as one `front` group, where it crosses their seam.
 * With an `outlineClass` it can be tapped: the outline fits the portion, and the invisible `tap` is where
 * it takes taps, trimmed when it is `crowded` (another topping rests behind it). `children` go on top:
 * the filter badge.
 */
export function Topping(p: {
  clipId: string;
  spot: Spot;
  portion: Portion;
  art: ManifestEntry;
  bases: readonly ManifestEntry[];
  outlineClass?: string | undefined;
  crowded?: boolean;
  children?: Drawn | false | null | undefined;
}) {
  const scale = pileScale(p.portion);
  const img = portionImage(p.art, p.spot.size);
  const oval = ovalOf(img.box);
  const foot = img.box.w * scale;
  const sh = restShadow(foot);
  const [front, right] = frontBases(p.spot, foot, p.bases).map(baseImage);
  const around = hitBox(img.box, p.spot.size * scale);
  const hit = p.crowded ? crowdedHitBox(around) : around;
  return (
    <g data-part="spot" transform={spotTransform(p.spot)}>
      <defs>
        {img.oval && (
          <clipPath id={p.clipId} clipPathUnits="userSpaceOnUse">
            <ellipse cx={f(oval.cx)} cy={f(oval.cy)} rx={f(oval.rx)} ry={f(oval.ry)} />
          </clipPath>
        )}
        {front && (
          <clipPath id={`${p.clipId}-front`} clipPathUnits="userSpaceOnUse">
            <path d={frontStrip(foot)} />
          </clipPath>
        )}
        {right && <HalfMask id={`${p.clipId}-front-left`} half="left" />}
        {right && <HalfMask id={`${p.clipId}-front-right`} half="right" />}
      </defs>
      <ellipse
        cx={f(sh.cx)}
        cy={f(sh.cy)}
        rx={f(sh.rx)}
        ry={f(sh.ry)}
        fill={CONTACT_SHADOW_FILL}
        opacity={contactOpacity(p.portion)}
        data-part="shadow"
      />
      <g data-part="lift">
        <g data-part="portion">
          <g data-part="pose" transform={poseTransform(p.spot.rot, scale)}>
            <ellipse
              cx={f(oval.cx)}
              cy={f(oval.cy)}
              rx={f(oval.rx)}
              ry={f(oval.ry)}
              fill={p.art.dominant}
              opacity={0}
              data-part="fallback"
            />
            <image
              ref={watchArt(img.src)}
              href={img.src}
              x={f(img.box.x)}
              y={f(img.box.y)}
              width={f(img.box.w)}
              height={f(img.box.h)}
              preserveAspectRatio={img.oval ? "xMidYMid slice" : "xMidYMid meet"}
              clipPath={img.oval ? `url(#${p.clipId})` : undefined}
              data-part="portion-image"
            />
          </g>
          {p.outlineClass !== undefined && (
            <>
              <rect
                x={f(around.x)}
                y={f(around.y)}
                width={f(around.w)}
                height={f(around.h)}
                rx={HIT_RADIUS}
                className={p.outlineClass}
                pointerEvents="none"
                data-part="outline"
              />
              <rect
                x={f(hit.x)}
                y={f(hit.y)}
                width={f(hit.w)}
                height={f(hit.h)}
                rx={HIT_RADIUS}
                fill="transparent"
                data-part="tap"
              />
            </>
          )}
        </g>
      </g>
      {front && right && (
        <g clipPath={`url(#${p.clipId}-front)`} pointerEvents="none" data-part="front">
          {(
            [
              ["left", front],
              ["right", right],
            ] as const
          ).map(([half, b]) => (
            <image
              key={half}
              href={b.src}
              x={f(b.box.x)}
              y={f(b.box.y)}
              width={f(b.box.w)}
              height={f(b.box.h)}
              preserveAspectRatio={b.crop ? "xMidYMid slice" : "xMidYMid meet"}
              transform={bowlTransform(p.spot)}
              mask={`url(#${p.clipId}-front-${half})`}
            />
          ))}
        </g>
      )}
      {front && !right && (
        <image
          href={front.src}
          x={f(front.box.x - p.spot.x)}
          y={f(front.box.y - p.spot.y)}
          width={f(front.box.w)}
          height={f(front.box.h)}
          preserveAspectRatio={front.crop ? "xMidYMid slice" : "xMidYMid meet"}
          clipPath={`url(#${p.clipId}-front)`}
          pointerEvents="none"
          data-part="front"
        />
      )}
      {p.children}
    </g>
  );
}

/**
 * One base: a kit's image of the food's surface; with two bases each is masked to its half (first
 * pick on the left) with a soft seam. A placeholder hero is cropped to the surface.
 */
export function Base(p: { clipId: string; half: FloorHalf; art: ManifestEntry }) {
  const img = baseImage(p.art);
  const half = p.half;
  const masked = !img.crop && half !== "full";
  return (
    <g data-part="base">
      {masked && <HalfMask id={p.clipId} half={half} />}
      {img.crop && (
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
        preserveAspectRatio={img.crop ? "xMidYMid slice" : "xMidYMid meet"}
        clipPath={img.crop ? `url(#${p.clipId})` : undefined}
        mask={masked ? `url(#${p.clipId})` : undefined}
        data-part="base-image"
      />
    </g>
  );
}

/** Layer 1: the bowl's flat shadow on the table. */
export function Surface() {
  const { cx, cy, rx, ry } = BOWL.shadow;
  return (
    <g data-layer="surface">
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill={CONTACT_SHADOW_FILL}
        opacity={TABLE_SHADOW_OPACITY}
      />
    </g>
  );
}

/** Layer 2: the empty bowl standing on its foot, or the vector bowl for a placeholder. */
export function BowlPhoto({ art }: { art: ManifestEntry }) {
  const img = bowlImage(art);
  const V = VECTOR_BOWL;
  const line = { stroke: COLOR.artLine, strokeWidth: V.line };
  return (
    <g data-layer="bowl">
      {img ? (
        <image
          href={img.src}
          x={f(img.box.x)}
          y={f(img.box.y)}
          width={f(img.box.w)}
          height={f(img.box.h)}
          preserveAspectRatio="xMidYMid meet"
        />
      ) : (
        <>
          <path d={V.body} fill={art.dominant} {...line} strokeLinejoin="round" />
          <ellipse {...V.rim} fill={art.dominant} {...line} />
          <ellipse {...V.inside} fill={COLOR.card} {...line} />
        </>
      )}
    </g>
  );
}

/** The clip all food layers share, for the group around the bases, toppings and sauces. */
export function FoodClip({ id }: { id: string }) {
  return (
    <defs>
      <clipPath id={id} clipPathUnits="userSpaceOnUse">
        <path d={foodClipPath()} />
      </clipPath>
    </defs>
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
