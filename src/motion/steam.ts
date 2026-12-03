// The idle steam (spec, Animation choreography > Idle detail; W22 B "Steam wisp loop starts"): each
// wisp in the `steam` layer rises and fades in turn, forever. Off under reduced motion, where the
// wisps stay still. It is not registered: finishing or replaying the bowl leaves it running.
import { gsap } from "./gsap.ts";
import type { Timeline } from "./types.ts";

const RISE = { y: -40, seconds: 3 } as const;
const FADE_IN = 1.2;
/** Seconds between one wisp and the next. */
const OFFSET = 1;

export function startSteam(layer: Element | null, reduced: boolean): Timeline | null {
  if (!layer || reduced) return null;
  const wisps = Array.from(layer.querySelectorAll("path"));
  if (!wisps.length) return null;
  const tl = gsap.timeline({ repeat: -1 });
  wisps.forEach((wisp, i) => {
    const at = i * OFFSET;
    tl.fromTo(wisp, { y: 0 }, { y: RISE.y, duration: RISE.seconds, ease: "sine.out" }, at);
    tl.fromTo(wisp, { opacity: 0 }, { opacity: 1, duration: FADE_IN, ease: "sine.inOut" }, at);
    tl.to(wisp, { opacity: 0, duration: RISE.seconds - FADE_IN, ease: "sine.in" }, at + FADE_IN);
  });
  return tl;
}
