// The sauce pours (brand guide section 6, Saucing the bowl; C7): one entrance per look, read from the
// layer's `data-look`. Thick sauce is squeezed along its line or spooned on in layers, medium spreads over
// the brow and then drips, thin runs down fast and pools. Each look has its own file in sauce/.
// A pour is one function of time, drawn by one tween, so a video frame that jumps to a moment shows what the
// page showed then. It moves the drawn parts, and what it needs besides (masks and a stream) exists only
// while it runs: at its end the layer is again exactly what the static bowl draws.
// Places in sauce/ are in the sauce's own frame, as scripts/art/sauce-shapes.mjs draws it: from the point
// its topping rests on, up is negative.
import type { SauceLook } from "../../lib/sauceLook.ts";
import { gsap } from "../gsap.ts";
import { REDUCED_FADE_SECONDS } from "../types.ts";
import type { SauceEntranceFn, SauceStyle } from "../types.ts";
import { draped } from "./sauce/draped.ts";
import { mound } from "./sauce/mound.ts";
import { puddle } from "./sauce/puddle.ts";
import { n, poolOf, Rig } from "./sauce/rig.ts";
import { FALL, POUR_SECONDS, type Pose } from "./sauce/time.ts";
import { wet } from "./sauce/wet.ts";
import { zigzag } from "./sauce/zigzag.ts";
import { remember, seal } from "./shared.ts";

/** A layer that names no look has no parts to pour: it fades. */
const FALLBACK_FADE = 0.3;
const pouring = new WeakMap<Element, Rig>();

const POURS: Record<SauceLook, (rig: Rig) => Pose> = {
  zigzag,
  mound,
  blanket: draped,
  glaze: draped,
  wet,
};

const isLook = (v: string | null): v is SauceLook => v !== null && v in POURS;

/** One tween of plain time that draws `pose`, whether it plays, is sought or is rewound. */
function played(seconds: number, layer: Element, pose: Pose) {
  let now = seconds;
  const clock = {
    get t() {
      return now;
    },
    set t(v: number) {
      now = v;
      pose(v);
    },
  };
  const tl = gsap.timeline();
  tl.fromTo(clock, { t: 0 }, { t: seconds, duration: seconds, ease: "none", data: layer }, 0);
  clock.t = 0;
  return tl;
}

function fade(layer: SVGGElement, seconds: number) {
  return played(seconds, layer, (t) => {
    layer.style.opacity = t < seconds ? n(t / seconds) : "";
    if (!layer.getAttribute("style")) layer.removeAttribute("style");
  });
}

const pourAs =
  (style: SauceStyle): SauceEntranceFn =>
  (layer, color, reduced) => {
    const recipe = { kind: "sauce", style, layer, color, reduced } as const;
    pouring.get(layer)?.end();
    pouring.delete(layer);
    const sauce = layer.querySelector<SVGElement>("[data-look]");
    const look = sauce?.getAttribute("data-look") ?? null;
    if (reduced || !sauce || !isLook(look)) {
      const seconds = reduced ? REDUCED_FADE_SECONDS : FALLBACK_FADE;
      const tl = fade(layer, seconds);
      return remember(seal(tl, { land: 0, settle: seconds, end: seconds }), recipe);
    }
    const rig = new Rig(layer, sauce);
    pouring.set(layer, rig);
    const pose = poolOf(rig) === "puddle" ? puddle(rig, look) : POURS[look](rig);
    const seconds = POUR_SECONDS[look];
    const tl = played(seconds, layer, (t) => {
      if (rig.ended) return;
      if (t >= seconds) {
        rig.rest();
        return;
      }
      rig.start();
      pose(t);
    });
    return remember(seal(tl, { land: FALL, settle: seconds, end: seconds }), recipe);
  };

/** C7 names an entrance by how the sauce is served. How it pours is its look's, so both are one. */
export const drizzle = pourAs("drizzle");
export const dollop = pourAs("dollop");
