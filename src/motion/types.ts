// Contract C7 (docs/factory/contracts.md): motion types.
import type { Bowl, Form, Portion } from "../contracts/domain.ts";
import type { Spot } from "../art/types.ts";

export type Timeline = gsap.core.Timeline;
export type SauceStyle = "drizzle" | "dollop";

export type EntranceCtx = {
  layer: SVGGElement;
  itemId: string;
  form: Form;
  portion: Portion;
  /** The topping's placed spot (for the round entrance's roll from the rim); null for a base. */
  spot: Spot | null;
  reduced: boolean;
};
// Labels "land" and "settle"; the timeline ends at the label "end".
export type EntranceFn = (ctx: EntranceCtx) => Timeline;
export type SauceEntranceFn = (layer: SVGGElement, color: string, reduced: boolean) => Timeline;

// Registry keys: `<step>:<id>` for picks, `sauce:<index>` for sauces.
export type MotionKey = `${"base" | "protein" | "veg"}:${string}` | `sauce:${number}`;

export type MasterReplayOpts = { maxSeconds: 4; reduced: boolean };
export type MasterReplayFn = (root: SVGSVGElement, bowl: Bowl, opts: MasterReplayOpts) => Timeline;

// Under reduced motion every entrance is a single opacity fade of this length.
export const REDUCED_FADE_SECONDS = 0.15;
