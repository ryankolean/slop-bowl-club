// When things happen in a sauce pour: its length, its beats and its easings.
import type { SauceLook } from "../../../lib/sauceLook.ts";
import { gsap } from "../../gsap.ts";

/** How long each look's pour takes. */
export const POUR_SECONDS: Record<SauceLook, number> = {
  zigzag: 0.64,
  mound: 0.64,
  blanket: 0.68,
  glaze: 0.68,
  wet: 0.6,
};
/** How long the stream takes to reach the food. */
export const FALL = 0.06;

export type Pt = readonly [number, number];
/** Draws the sauce as it is `t` seconds into its pour. */
export type Pose = (t: number) => void;

export type Ease = (p: number) => number;
export const LINEAR: Ease = (p) => p;
export const IN: Ease = gsap.parseEase("power2.in");
export const OUT: Ease = gsap.parseEase("power2.out");
export const FAST_OUT: Ease = gsap.parseEase("power3.out");
export const IN_OUT: Ease = gsap.parseEase("sine.inOut");

/** How far a beat that starts at `from` and takes `seconds` has come, 0 to 1. */
export const beat = (t: number, from: number, seconds: number, ease: Ease = LINEAR): number =>
  ease(Math.max(0, Math.min(1, (t - from) / seconds)));

/** A value that passes through `[time, value]` keys. */
export function through(t: number, ...keys: readonly Pt[]): number {
  let value = keys[0]?.[1] ?? 0;
  for (let i = 1; i < keys.length; i++) {
    const [t0, v0] = keys[i - 1] ?? [0, 0];
    const [t1, v1] = keys[i] ?? [0, 0];
    if (t > t0) value = v0 + (v1 - v0) * beat(t, t0, t1 - t0, IN_OUT);
  }
  return value;
}

export const mix = (a: number, b: number, p: number) => a + (b - a) * p;
