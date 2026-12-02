// Contract C7 registry. Stub from T10; T25 implements it and deletes `__STUB__`.
// Safe fake: every entrance is the reduced-motion fade, and the registry jumps timelines to the
// end instead of choreographing them, so consumers get real timelines before T25.
import { gsap } from "gsap";
import type { Form } from "../contracts/domain.ts";
import { REDUCED_FADE_SECONDS } from "./types.ts";
import type { EntranceFn, MasterReplayFn, SauceEntranceFn, SauceStyle, Timeline } from "./types.ts";

export const __STUB__ = true;

function fade(target: Element): Timeline {
  return gsap
    .timeline()
    .addLabel("land", 0)
    .fromTo(target, { opacity: 0 }, { opacity: 1, duration: REDUCED_FADE_SECONDS })
    .addLabel("settle")
    .addLabel("end");
}

const entrance: EntranceFn = (ctx) => fade(ctx.layer);
const sauce: SauceEntranceFn = (layer) => fade(layer);

export const ENTRANCES: Record<Form, EntranceFn> = {
  grain: entrance,
  chunk: entrance,
  slice: entrance,
  shred: entrance,
  round: entrance,
  floret: entrance,
};

export const SAUCE_ENTRANCE: Record<SauceStyle, SauceEntranceFn> = {
  drizzle: sauce,
  dollop: sauce,
};

const running = new Map<string, Timeline>();

export function play(key: string, tl: Timeline): void {
  running.get(key)?.progress(1);
  running.set(key, tl);
}

export function exit(key: string): Promise<void> {
  running.get(key)?.kill();
  running.delete(key);
  return Promise.resolve();
}

export const masterReplay: MasterReplayFn = () => gsap.timeline().progress(1);

export function finishAll(): void {
  for (const tl of running.values()) tl.progress(1);
  running.clear();
}
