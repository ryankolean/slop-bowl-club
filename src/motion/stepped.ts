// Held drawings (design section 1): the eased tweens of one phase are built into a paused
// timeline, and a stepped driver scrubs it. The curve still decides where each drawing lands; the
// stepping only decides when the picture changes. One driver per phase, never `gsap.ticker.fps()`,
// which would throttle every animation on the page.
import { mulberry32, seedFrom } from "../lib/rng.ts";
import { gsap } from "./gsap.ts";
import type { Timeline } from "./types.ts";

/** One drawing at 24 fps: "on 2s" is 12 a second, "on 3s" is 8 a second. */
export const DRAWING = { on2: 1 / 12, on3: 1 / 8 } as const;

/**
 * Jump-start steps, as the demo's CSS `steps(n, jump-start)`: the first drawing shows at once and
 * each of the n pictures is held one drawing. GSAP's own `steps(n)` holds n + 1 pictures, so each
 * would be shorter than a drawing. Exactly 0 stays 0, so a paused timeline paints its start state.
 */
function jumpStart(n: number): (p: number) => number {
  return (p) => (p <= 0 ? 0 : Math.min(1, (Math.floor(n * Math.min(p, 1 - 1e-9)) + 1) / n));
}

/** Takes `inner` off the root timeline: only its driver plays it from now on. */
function own(inner: Timeline): void {
  inner.pause(0);
  inner.parent?.remove(inner);
}

/** Plays `inner` (paused here) over its own duration, changing the picture once per drawing. */
export function stepped(inner: Timeline, rate: number): gsap.core.Tween {
  own(inner);
  const d = inner.duration();
  const n = Math.max(1, Math.round(d / rate));
  // The tween writes the inner timeline's own progress, so a seek with events suppressed (the
  // video encoder's `time(t, true)`) still draws the right picture; an onUpdate would not run.
  return gsap.fromTo(inner, { progress: 0 }, { progress: 1, duration: d, ease: jumpStart(n) });
}

/**
 * No two picks stamped alike: a seeded ±8% on the move's durations and a ±4 degree start
 * rotation. Seeded from the item and its spot, so the live bowl and a replay match.
 */
export function variation(itemId: string, index: number): { k: number; rot: number } {
  const rnd = mulberry32(seedFrom(itemId, `motion:${String(index)}`));
  return { k: 1 + (rnd() * 2 - 1) * 0.08, rot: (rnd() * 2 - 1) * 4 };
}

/** One phase of a move: it runs up to `until` (inner seconds), on drawings of `rate`, or smooth. */
export type Phase = { until: number; rate: number | null };

/**
 * Plays the phases of `inner` (paused here) back to back in `outer`, each with its own drawing
 * rate, so one move can travel on 2s, hold a contact drawing and settle smooth. Outer time equals
 * inner time, so labels set on `outer` match the inner recipe.
 */
export function drive(inner: Timeline, phases: readonly Phase[], outer: Timeline): Timeline {
  own(inner);
  let from = 0;
  for (const ph of phases) {
    const len = ph.until - from;
    if (len <= 0) continue;
    const ease = ph.rate === null ? "none" : jumpStart(Math.max(1, Math.round(len / ph.rate)));
    // Tweens the inner timeline's own time (see `stepped`): it holds under suppressed events.
    outer.fromTo(
      inner,
      { time: from },
      { time: ph.until, duration: len, ease, immediateRender: false },
      from,
    );
    from = ph.until;
  }
  return outer;
}
