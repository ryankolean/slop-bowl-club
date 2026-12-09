// The master replay (spec, Animation choreography > Replay; C7): one seekable timeline that builds
// the bowl as drawn in `root`: bases, then topping spots in pick order, then sauces, each with its own
// entrance, overlapping like quick picks. When that runs past `maxSeconds`, every start and every
// entrance compresses by the same factor. Under reduced motion it jumps to the end.
// The live bowl, the landing hero and the hidden export copy (T35, video) all use it, so it reads
// only the C6 layer ids and `data-*` attributes, never React state.
import type { Bowl, Form, Portion } from "../contracts/domain.ts";
import { ingredientById } from "../data/index.ts";
import type { Spot } from "../art/types.ts";
import { ENTRANCES, SAUCE_ENTRANCE, parts } from "./entrances/index.ts";
import { clearGoo, gooOn, applyGoo } from "./goo.ts";
import { gsap } from "./gsap.ts";
import type { EntranceCtx, MasterReplayFn, Timeline } from "./types.ts";

/** Gaps between entrance starts, in seconds, before compression. */
const GAP = { base: 0.3, spot: 0.35, sauce: 0.5, afterBases: 0.15 } as const;
const PORTIONS: readonly Portion[] = ["light", "regular", "extra"];

function layerIndex(el: Element): number {
  return Number(/-(\d+)$/.exec(el.getAttribute("data-layer") ?? "")?.[1] ?? 0);
}

function layers(root: Element, prefix: string): SVGGElement[] {
  return Array.from(root.querySelectorAll<SVGGElement>(`[data-layer^="${prefix}-"]`))
    .filter((el) => el.getAttribute("data-leaving") !== "true")
    .sort((a, b) => layerIndex(a) - layerIndex(b));
}

function portionOf(bowl: Bowl, id: string, layer: Element): Portion {
  const pick = [...bowl.base, ...bowl.protein, ...bowl.veg].find((p) => p.id === id);
  if (pick) return pick.portion;
  const attr = layer.getAttribute("data-portion");
  return PORTIONS.find((p) => p === attr) ?? "regular";
}

// GSAP rewrites a tweened transform as `matrix(a,b,c,d,e,f)`, so both forms are read back.
const NUMS = /-?[\d.]+(?:e-?\d+)?/g;

function readTransform(t: string): { x: number; y: number; rot: number } {
  const n = (t.match(NUMS) ?? []).map(Number);
  if (t.startsWith("matrix")) {
    const [a = 1, b = 0, , , e = 0, f = 0] = n;
    return { x: e, y: f, rot: (Math.atan2(b, a) * 180) / Math.PI };
  }
  if (t.startsWith("translate")) return { x: n[0] ?? 0, y: n[1] ?? 0, rot: 0 };
  if (t.startsWith("rotate")) return { x: 0, y: 0, rot: n[0] ?? 0 };
  return { x: 0, y: 0, rot: 0 };
}

/** A drawn topping's spot, read back from its C6 `spot` and `pose` transforms; null for a base. */
export function spotOf(layer: Element): Spot | null {
  const spot = layer.querySelector('[data-part="spot"]');
  if (!spot) return null;
  const at = readTransform((spot.getAttribute("transform") ?? "").trim());
  const pose = layer.querySelector('[data-part="pose"]');
  const { rot } = readTransform((pose?.getAttribute("transform") ?? "").trim());
  const index = Number(/-(\d+)$/.exec(layer.getAttribute("data-layer") ?? "")?.[1] ?? 0);
  return { index, x: at.x, y: at.y, rot, size: 0 };
}

/** An entrance context for a drawn pick layer, from its `data-item` and its spot. */
export function ctxFromLayer(
  layer: SVGGElement,
  reduced: boolean,
  bowl?: Bowl,
): EntranceCtx | null {
  const id = layer.getAttribute("data-item");
  if (!id) return null;
  const form: Form = ingredientById(id)?.form ?? "chunk";
  const empty: Bowl = { base: [], protein: [], veg: [], sauces: [] };
  return {
    layer,
    itemId: id,
    form,
    portion: portionOf(bowl ?? empty, id, layer),
    spot: spotOf(layer),
    reduced,
  };
}

function sauceTimeline(layer: SVGGElement, reduced: boolean): Timeline {
  const drizzle = parts(layer, "hit").length > 0;
  const color = parts(layer, "color")[0];
  const hex = (drizzle ? color?.getAttribute("stroke") : color?.getAttribute("fill")) ?? "";
  return SAUCE_ENTRANCE[drizzle ? "drizzle" : "dollop"](layer, hex, reduced);
}

export const buildReplay: MasterReplayFn = (root, bowl, opts) => {
  const sauces = layers(root, "sauce");
  // Goo never rides an animation: off now, back on the layers that had it once the replay ends.
  const gooed = sauces.filter(gooOn);
  for (const layer of gooed) clearGoo(layer);

  const steps: { tl: Timeline; at: number }[] = [];
  let at = 0;
  const pick = (layer: SVGGElement, gap: number) => {
    const ctx = ctxFromLayer(layer, opts.reduced, bowl);
    if (!ctx) return;
    steps.push({ tl: ENTRANCES[ctx.form](ctx), at });
    at += gap;
  };
  for (const layer of layers(root, "floor")) pick(layer, GAP.base);
  if (steps.length) at += GAP.afterBases - GAP.base;
  for (const layer of layers(root, "wedge")) pick(layer, GAP.spot);
  for (const layer of sauces) {
    steps.push({ tl: sauceTimeline(layer, opts.reduced), at });
    at += GAP.sauce;
  }

  const natural = Math.max(0, ...steps.map((s) => s.at + s.tl.duration()));
  // A hair under the cap, so float rounding never lands past it.
  const k = natural > opts.maxSeconds ? (opts.maxSeconds / natural) * 0.999 : 1;
  const master = gsap.timeline({
    onComplete: () => {
      for (const layer of gooed) applyGoo(layer);
    },
  });
  for (const s of steps) master.add(s.tl.timeScale(1 / k), s.at * k);
  if (opts.reduced) master.progress(1);
  return master;
};
