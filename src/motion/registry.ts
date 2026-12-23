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

/** Spec: the exit is the entrance reversed at 1.5x, then a fade. */
const EXIT_SPEED = 1.5;
const PICK_OR_SAUCE = /^(base|protein|veg|sauce):/;

const running = new Map<string, Timeline>();
// The svg each key last played in: by exit time the live layer is gone and only its `:out` copy is
// left in that svg.
const roots = new Map<string, SVGSVGElement>();
const exiting = new Set<Timeline>();
let latestExit: Timeline | null = null;
// Picks drawn but hidden until their entrance starts, by key, with the layer that is hidden.
// `skipped` runs if `finishAll` ends the wait, since no entrance will play then.
const held = new Map<string, { layer: Element; skipped: (() => void) | undefined }>();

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

/**
 * Hides a just-drawn pick until its entrance starts (spec, Ingredient art: up to 300 ms of decode),
 * so it never paints at its end state first. Called before paint.
 */
export function hold(key: string, layer: Element, skipped?: () => void): void {
  held.set(key, { layer, skipped });
  gsap.set(layer, { opacity: 0 });
}

/**
 * Hands a held layer to its entrance, right before the entrance is built in the same task, so the
 * entrance's own start state is what paints next. False when the hold was already cleared (exit,
 * `finishAll`, or an earlier entrance for the same key): the caller then skips its entrance. The
 * reduced fade starts from the held opacity 0, so that layer stays shut; opening it would show it
 * whole until GSAP writes the fade's lazily rendered start value.
 */
export function release(key: string, layer: Element, reduced: boolean): boolean {
  if (held.get(key)?.layer !== layer) return false;
  held.delete(key);
  if (!reduced) gsap.set(layer, { opacity: 1 });
  return true;
}

/**
 * Never slower to build (design section 2, Input): a new pick, removal, Portion change or step
 * change first jumps every running set-down and sauce draw to its end, tail included. Nothing
 * waits on a tail. Other motion (cards, meter, reflow, the replay) is left alone.
 */
export function finishEntrances(except?: string): void {
  for (const [k, tl] of running) {
    if (k === except || !PICK_OR_SAUCE.test(k)) continue;
    if (!tl.paused() && tl.progress() < 1) tl.progress(1);
  }
}

export function play(key: string, tl: Timeline): void {
  const prev = running.get(key);
  running.set(key, tl);
  const recipe = recipeOf(tl);
  const svg = layerOf(recipe)?.ownerSVGElement;
  if (svg) roots.set(key, svg);
  // Set before finishing the earlier timeline, so its completion sees it was replaced.
  if (prev && prev !== tl) prev.progress(1);
  if (PICK_OR_SAUCE.test(key)) finishEntrances(key);
  const restore = suspendGoo(targetsOf(tl));
  chain(tl, () => {
    restore();
    // Goo goes on in one step, the moment the dollop lands, and only for the draw still current.
    // Never on a drizzle (brand guide section 6): it would erase the fine line and the shines.
    if (recipe?.kind === "sauce" && recipe.style === "dollop" && running.get(key) === tl) {
      applyGoo(recipe.layer);
    }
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
  finishEntrances();
  const recipe = tl ? recipeOf(tl) : undefined;
  const progress = tl ? tl.progress() : 1;
  // Mid-entrance, the entrance stops where it is; the exit plays back from that point. Its nested
  // effect beats are killed one by one first: `kill()` interrupts only the timeline it is called
  // on, and an interrupted beat removes its effect nodes.
  for (const child of tl?.getChildren(true, false, true) ?? []) child.kill();
  tl?.kill();
  const layer = leavingLayer(key);
  roots.delete(key);
  // Removed before its entrance started: it was never seen, so it leaves unseen.
  if (held.delete(key)) {
    if (layer) gsap.set(layer, { opacity: 0 });
    return Promise.resolve();
  }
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
      // Only the move plays back: the tail (jiggle, still beat, glint) leaves nothing to undo.
      const from = Math.min(back.duration() * progress, back.labels["settle"] ?? back.duration());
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

/**
 * Runs `fn` once the master replay is over: when its timeline completes (its natural end, a tap
 * that finishes it, `finishAll()`, or a newer replay), or now when none is playing. Work that
 * decodes images (the share cards) waits on this, so it never lands mid-replay.
 */
export function afterReplay(fn: () => void): void {
  const tl = running.get("replay");
  if (!tl || tl.paused() || tl.progress() >= 1) {
    fn();
    return;
  }
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    fn();
  };
  chain(tl, once);
  // A replay killed without finishing (an unmount mid-replay) never completes.
  const prev: unknown = tl.eventCallback("onInterrupt");
  tl.eventCallback("onInterrupt", () => {
    if (typeof prev === "function") (prev as () => void)();
    once();
  });
}

export function finishAll(): void {
  for (const tl of [...running.values(), ...exiting]) tl.progress(1);
  // A pick still waiting on its art jumps to its end state too; its entrance is then skipped.
  for (const { layer, skipped } of held.values()) {
    gsap.set(layer, { opacity: 1 });
    skipped?.();
  }
  held.clear();
  running.clear();
  roots.clear();
  exiting.clear();
}

watchNavigation(finishAll);
