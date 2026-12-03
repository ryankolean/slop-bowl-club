// Contract C7 registry (T25): every entrance, exit and replay runs through here, so rapid taps,
// deselects, navigation and reduced motion can reach it. Keys are `<step>:<id>` for picks and
// `sauce:<index>` for sauces; other motion (cards, meter, reflow, wobble, the replay) shares the
// map under its own keys.
import { ENTRANCES, SAUCE_ENTRANCE, recipeOf, type Recipe } from "./entrances/index.ts";
import { applyGoo, clearGoo, suspendGoo } from "./goo.ts";
import { gsap } from "./gsap.ts";
import { watchNavigation } from "./navigation.ts";
import { prefersReducedMotion } from "./reduced.ts";
import { buildReplay, ctxFromLayer } from "./replay.ts";
import { REDUCED_FADE_SECONDS } from "./types.ts";
import type { MasterReplayFn, Timeline } from "./types.ts";

export { ENTRANCES, SAUCE_ENTRANCE };

/** Spec, rapid taps: a running entrance jumps here when the next one starts. */
const RAPID_TAP_PROGRESS = 0.9;
/** Spec: the exit is the entrance reversed at 1.5x, then a fade. */
const EXIT_SPEED = 1.5;
const PICK_OR_SAUCE = /^(base|protein|veg|sauce):/;

const running = new Map<string, Timeline>();
// The svg each key last played in: by exit time the live layer is gone and only its `:out` copy is
// left in that svg.
const roots = new Map<string, SVGSVGElement>();
const exiting = new Set<Timeline>();
let latestExit: Timeline | null = null;

function targetsOf(tl: Timeline): Element[] {
  return tl
    .getChildren(true, true, false)
    .flatMap((child) => (child instanceof gsap.core.Tween ? child.targets<unknown>() : []))
    .filter((t): t is Element => typeof Element !== "undefined" && t instanceof Element);
}

function layerOf(recipe: Recipe | undefined): SVGGElement | null {
  if (!recipe) return null;
  return recipe.kind === "pick" ? recipe.ctx.layer : recipe.layer;
}

function chain(tl: Timeline, fn: () => void): void {
  const prev: unknown = tl.eventCallback("onComplete");
  tl.eventCallback("onComplete", () => {
    if (typeof prev === "function") (prev as () => void)();
    fn();
  });
}

export function play(key: string, tl: Timeline): void {
  const prev = running.get(key);
  running.set(key, tl);
  const recipe = recipeOf(tl);
  const svg = layerOf(recipe)?.ownerSVGElement;
  if (svg) roots.set(key, svg);
  // Set before finishing the earlier timeline, so its completion sees it was replaced.
  if (prev && prev !== tl) prev.progress(1);
  if (PICK_OR_SAUCE.test(key)) {
    for (const [k, other] of running) {
      if (k === key || !PICK_OR_SAUCE.test(k)) continue;
      if (!other.paused() && other.progress() < RAPID_TAP_PROGRESS) {
        other.progress(RAPID_TAP_PROGRESS);
      }
    }
  }
  const restore = suspendGoo(targetsOf(tl));
  chain(tl, () => {
    restore();
    // Goo goes on in one step, the moment the draw ends, and only for the draw still current.
    if (recipe?.kind === "sauce" && running.get(key) === tl) applyGoo(recipe.layer);
  });
}

function quote(s: string): string {
  return s.replace(/["\\]/g, "\\$&");
}

function leavingLayer(key: string): SVGGElement | null {
  const scope: ParentNode | undefined =
    roots.get(key) ?? (typeof document === "undefined" ? undefined : document);
  return scope?.querySelector<SVGGElement>(`[data-key="${quote(key)}:out"]`) ?? null;
}

function rebuild(recipe: Recipe | undefined, layer: SVGGElement): Timeline | null {
  if (recipe?.kind === "pick") {
    return ENTRANCES[recipe.ctx.form]({ ...recipe.ctx, layer, reduced: false });
  }
  if (recipe?.kind === "sauce") return SAUCE_ENTRANCE[recipe.style](layer, recipe.color, false);
  // Never played here (it was in the bowl from the first render): rebuild from the drawn layer.
  const ctx = ctxFromLayer(layer, false);
  return ctx ? ENTRANCES[ctx.form](ctx) : null;
}

function reducedOf(recipe: Recipe | undefined): boolean {
  if (!recipe) return prefersReducedMotion();
  return recipe.kind === "pick" ? recipe.ctx.reduced : recipe.reduced;
}

export function exit(key: string): Promise<void> {
  const tl = running.get(key);
  running.delete(key);
  const recipe = tl ? recipeOf(tl) : undefined;
  const progress = tl ? tl.progress() : 1;
  // Mid-entrance, the entrance stops where it is; the exit plays back from that point.
  tl?.kill();
  const layer = leavingLayer(key);
  roots.delete(key);
  if (!layer) return Promise.resolve();
  clearGoo(layer);
  return new Promise<void>((resolve) => {
    const done = () => {
      exiting.delete(out);
      resolve();
    };
    const out = gsap.timeline({ onComplete: done, onInterrupt: done });
    const back = !reducedOf(recipe) && progress > 0 ? rebuild(recipe, layer) : null;
    if (back) {
      const from = back.duration() * progress;
      back.pause(from);
      out.add(back.tweenFromTo(from, 0, { duration: from / EXIT_SPEED, ease: "none" }), 0);
    }
    out.to(layer, { opacity: 0, duration: REDUCED_FADE_SECONDS, ease: "power1.in" });
    exiting.add(out);
    latestExit = out;
  });
}

/** Test seam: the most recent exit timeline. */
export function lastExit(): Timeline | null {
  return latestExit;
}

export const masterReplay: MasterReplayFn = (root, bowl, opts) => {
  const tl = buildReplay(root, bowl, opts);
  play("replay", tl);
  return tl;
};

export function finishAll(): void {
  for (const tl of [...running.values(), ...exiting]) tl.progress(1);
  running.clear();
  roots.clear();
  exiting.clear();
}

watchNavigation(finishAll);
