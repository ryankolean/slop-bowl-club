// Timing shared by the overlay primitives (spec, Motion vocabulary and Reduced motion). Sheets and
// popovers move on transform; under reduced motion everything becomes a short opacity fade.
import { MOTION } from "../../styles/tokens.ts";

export const SLIDE_SECONDS = MOTION.flip / 1000;
export const FADE_SECONDS = MOTION.reducedFade / 1000;

// The fixture route forces reduced motion with `data-reduced-motion` on <html>.
export function reducedMotion(): boolean {
  if (document.documentElement.dataset["reducedMotion"] === "true") return true;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}
