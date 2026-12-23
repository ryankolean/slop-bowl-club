// The sauces' part of the bowl's motion (brand guide section 6, Saucing the bowl; T74). A sauce that is new
// is poured. One that was already in the bowl goes with its topping, and changes shape on the way. No sauce
// lies on a topping that is still in the air: it stays where it was, or unpoured, until the topping lands.
import { gsap } from "gsap";
import { fmt } from "../../art/geometry.ts";
import type { LiveBowl } from "../../state/types.ts";
import { SAUCE_ENTRANCE, finishPours, play } from "../../motion/registry.ts";

// Guide section 6: once the topping it goes to has landed, a sauce follows in 300 ms.
const FOLLOW_SECONDS = 0.3;
/** Between two sauces that come in one change. */
const POUR_GAP = 0.3;
/** How fast a sauce goes with the topping it lay on. */
const LEAVE_SECONDS = 0.15;
const EASE = "power2.out";

/** A sauce as it shows in the bowl: its place, its shape, what it lies on, and its drawing to copy. */
export type Poured = { at: string; shape: string; target: string | null; look: SVGElement };
/** The sauces that show, by slot. `""` where one is still to be poured. */
export type Shown = { sauces: string[]; poured: Poured[] };
/** The picks that are drawn but not yet at rest, by key. `down` once they have landed. */
export type Arrivals = Map<string, { layer: Element; down: boolean }>;
/** A topping's way in the reflow, and how much it grows on it. */
export type Way = {
  from: { x: number; y: number };
  to: { x: number; y: number };
  grows: number;
};

type Place = readonly [x: number, y: number, size: number];

const placeOf = (at: string): Place => {
  const [x = 0, y = 0, size = 1] = (at.match(/-?[\d.]+/g) ?? []).map(Number);
  return [x, y, size];
};
const written = ([x, y, size]: Place) => `translate(${fmt(x)} ${fmt(y)}) scale(${fmt(size)})`;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Tweens `draw` from 0 to 1. Its end is drawn by value, so it leaves exactly what `draw(1)` writes. */
function tweenShare(draw: (p: number) => void, duration: number): gsap.core.Tween {
  const v = { p: 0 };
  draw(0);
  return gsap.to(v, {
    p: 1,
    duration,
    ease: EASE,
    onUpdate: () => {
      draw(v.p);
    },
  });
}

/** Shows a share of `el`; the whole of it leaves no style behind. */
function setShare(el: SVGElement, share: number): void {
  el.style.opacity = share < 1 ? String(share) : "";
  if (!el.getAttribute("style")) el.removeAttribute("style");
}

function layerAt(root: Element, i: number): SVGGElement | null {
  return root.querySelector<SVGGElement>(`[data-layer="sauce-${String(i)}"]`);
}

const lookIn = (layer: Element | null) => layer?.querySelector<SVGElement>("[data-look]") ?? null;

/** Puts a copy of a sauce as it was under the layer's own. It bears no names, so nothing takes it for one. */
function copyUnder(layer: SVGGElement, { look, at }: Poured): SVGElement {
  const copy = look.cloneNode(true) as SVGElement;
  for (const el of [copy, ...copy.querySelectorAll<SVGElement>("*")]) {
    for (const name of ["part", "look", "pool", "color", "target"])
      el.removeAttribute(`data-${name}`);
    el.removeAttribute("class");
  }
  copy.setAttribute("data-under", "");
  copy.setAttribute("transform", at);
  lookIn(layer)?.before(copy);
  return copy;
}

/**
 * A sauce on its way from where it lay to where it lies now. Its outline cannot morph, so when its shape
 * changes, the new drawing fades in over a copy of the old one, which goes once it is covered: some sauce
 * always shows.
 */
class Move {
  /**
   * What the drawn sauce was last put at. It ends in a space, which React never writes, so a place that React
   * has just set back to the very same one is not taken for this move's.
   */
  last = "";
  /** The topping it waits for. */
  waits: string | null = null;
  private timeline: gsap.core.Timeline | null = null;
  private from: Place;
  private readonly copy: SVGElement | null;

  constructor(
    layer: SVGGElement,
    readonly look: SVGElement,
    from: Poured,
    readonly to: Poured,
  ) {
    this.from = placeOf(from.at);
    this.copy = from.shape === to.shape ? null : copyUnder(layer, from);
    this.draw(0);
  }

  draw(p: number): void {
    if (p >= 1) {
      this.last = this.to.at;
      this.look.setAttribute("transform", this.last);
      if (this.copy) setShare(this.look, 1);
      this.copy?.remove();
      return;
    }
    const [a, b] = [this.from, placeOf(this.to.at)];
    this.last = `${written([mix(a[0], b[0], p), mix(a[1], b[1], p), mix(a[2], b[2], p)])} `;
    this.look.setAttribute("transform", this.last);
    if (!this.copy) return;
    // With nothing left to hold it up, the old coat sinks.
    const sinks = this.to.target === null ? `scale(1 ${fmt(1 - 0.65 * p)})` : "";
    this.copy.setAttribute("transform", this.last + sinks);
    setShare(this.look, Math.min(1, p / 0.55));
    setShare(this.copy, Math.min(1, (1 - p) / 0.45));
  }

  /** While it waits, it goes along with the topping it still lies on. */
  ride(to: Place): (p: number) => void {
    const from = this.from;
    return (p) => {
      this.from = [mix(from[0], to[0], p), mix(from[1], to[1], p), mix(from[2], to[2], p)];
      this.draw(0);
    };
  }

  /** The topping is down: the sauce follows. */
  go(key: string): void {
    this.waits = null;
    this.timeline = gsap.timeline().add(
      tweenShare((p) => {
        this.draw(p);
      }, FOLLOW_SECONDS),
    );
    play(key, this.timeline);
  }

  end(): void {
    this.timeline?.progress(1);
    this.draw(1);
  }
}

type Waiting = { looks: SVGElement[]; go: () => void };
type State = { moves: Map<number, Move>; pours: Waiting | null; shown: Shown | null };
// Per bowl, outside React: motion state, never read while rendering.
const states = new WeakMap<Element, State>();

function stateOf(root: Element): State {
  const state = states.get(root) ?? { moves: new Map<number, Move>(), pours: null, shown: null };
  states.set(root, state);
  return state;
}

function reveal(waiting: Waiting): void {
  for (const look of waiting.looks) look.removeAttribute("visibility");
}

/**
 * Reads the sauces back as React has just drawn them, ending every pour, move and wait still on them.
 * `endReflow` ends the bowl's reflow, which may carry some of them.
 */
export function readPoured(root: Element, count: number, endReflow: () => void): Poured[] {
  const state = stateOf(root);
  finishPours();
  const drawn = Array.from({ length: count }, (_, i) => {
    const look = lookIn(layerAt(root, i));
    if (!look) return null;
    const now = look.getAttribute("transform") ?? "";
    const move = [...state.moves.values()].find((m) => m.look === look);
    return { look, at: move?.last === now ? move.to.at : now };
  });
  endReflow();
  for (const move of state.moves.values()) move.end();
  state.moves.clear();
  if (state.pours) reveal(state.pours);
  state.pours = null;
  return drawn.flatMap((d) => {
    if (!d) return [];
    const { look, at } = d;
    // What was running has just written its own end.
    if (look.getAttribute("transform") !== at) look.setAttribute("transform", at);
    const { look: kind = "", pool = "", target = null } = look.dataset;
    const shape = `${kind} ${pool}`;
    return [{ at, shape, target, look: look.cloneNode(true) as SVGElement }];
  });
}

/**
 * Which old sauce each one is, or -1 for a new one. A sauce keeps its look and mix when the one before it is
 * removed, so it may have changed slots; each old one is claimed once, by its own slot first.
 */
function matched(now: readonly string[], prev: readonly string[]): number[] {
  const was = now.map((sig, i) => (prev[i] === sig ? i : -1));
  now.forEach((sig, i) => {
    if (was[i] === -1) was[i] = prev.findIndex((old, at) => old === sig && !was.includes(at));
  });
  return was;
}

/** The old sauce stays under the pour until that covers the food, so none of it flashes bare. */
function pourOver(layer: SVGGElement, old: Poured, tl: gsap.core.Timeline): void {
  const copy = copyUnder(layer, old);
  const seconds = tl.duration();
  tl.to(copy, { opacity: 0, duration: seconds * 0.35, ease: "power1.in" }, seconds * 0.55);
  // At the end by whatever way it comes: played out, jumped to, or thrown away.
  const gone = () => {
    copy.remove();
  };
  tl.eventCallback("onComplete", gone);
  tl.eventCallback("onInterrupt", gone);
}

type Pour = {
  i: number;
  layer: SVGGElement;
  look: SVGElement;
  sauce: LiveBowl["sauces"][number];
  old: Poured | null;
};

/** One timeline for all of them, since a sauce that starts to play ends any other that does. */
function pourAll(pours: readonly Pour[], reduced: boolean, delay = 0): void {
  const [first] = pours;
  if (!first) return;
  const tl = gsap.timeline({ delay });
  pours.forEach(({ layer, sauce, old }, n) => {
    const pour = SAUCE_ENTRANCE[sauce.style](layer, sauce.color, reduced);
    if (old && !reduced) pourOver(layer, old, pour);
    tl.add(pour, reduced ? 0 : n * POUR_GAP);
  });
  play(`sauce:${String(first.i)}`, tl);
}

/**
 * Moves the sauces that stay and pours the ones that are new. `now` is what this change draws; where a sauce
 * waits, it is set to what shows meanwhile, so the next change starts from what is seen.
 */
export function sauceMotion(a: {
  root: Element;
  sauces: LiveBowl["sauces"];
  prev: Shown;
  now: Shown;
  arriving: Arrivals;
  /** Whether a pick came in this change. */
  fresh: boolean;
  /** Whether a topping is in the bowl. */
  holds: (key: string) => boolean;
  ways: ReadonlyMap<string, Way>;
  /** The reflow the sauces glide in, and how long it takes. */
  reflow: gsap.core.Timeline;
  seconds: number;
  reduced: boolean;
  /** Keeps what starts later in the bowl's own motion scope. */
  safe: (fn: () => void) => () => void;
}): void {
  const { root, prev, now, reflow, reduced } = a;
  const state = stateOf(root);
  state.shown = now;
  const sigs = [...now.sauces];
  const was = matched(sigs, prev.sauces);
  const aloft = (key: string | null) => key !== null && a.arriving.get(key)?.down === false;
  const pours: Pour[] = [];

  a.sauces.forEach((sauce, i) => {
    const layer = layerAt(root, i);
    const look = lookIn(layer);
    const to = now.poured[i];
    if (!layer || !look || !to) return;
    const from = prev.poured[was[i] ?? -1];
    if (!from) {
      // Not when the old one has only moved to the other slot: it is still in the bowl.
      const old = prev.sauces[i] && !was.includes(i) ? prev.poured[i] : undefined;
      pours.push({ i, layer, look, sauce, old: old ?? null });
      return;
    }
    if (reduced || (from.at === to.at && from.shape === to.shape)) return;
    const waits = from.target !== to.target && aloft(to.target);
    if (waits && from.target !== null && !a.holds(from.target)) {
      // Nothing is left to lie on until then: it goes with its topping, and the next one gets its own.
      pours.push({ i, layer, look, sauce, old: from });
      return;
    }
    const move = new Move(layer, look, from, to);
    state.moves.set(i, move);
    if (!waits) {
      const draw = (p: number) => {
        move.draw(p);
      };
      reflow.add(tweenShare(draw, a.seconds), 0);
      return;
    }
    move.waits = to.target;
    now.poured[i] = from;
    const way = from.target === null ? undefined : a.ways.get(from.target);
    if (!way) return;
    const [x, y, size] = placeOf(from.at);
    const rides: Place = [
      way.to.x + (x - way.from.x) * way.grows,
      way.to.y + (y - way.from.y) * way.grows,
      size * way.grows,
    ];
    now.poured[i] = { ...from, at: written(rides) };
    reflow.add(tweenShare(move.ride(rides), a.seconds), 0);
  });

  const waits =
    !reduced &&
    a.arriving.size > 0 &&
    pours.some(({ i }) => {
      const target = now.poured[i]?.target ?? null;
      return a.fresh || target === null || a.arriving.has(target);
    });
  if (!waits) {
    // Its topping may still be making room.
    const glides = pours.some(({ i }) => a.ways.has(now.poured[i]?.target ?? ""));
    pourAll(pours, reduced, glides && !reduced ? a.seconds : 0);
    return;
  }
  for (const { i, layer, look, old } of pours) {
    now.sauces[i] = "";
    look.setAttribute("visibility", "hidden");
    if (!old) continue;
    const copy = copyUnder(layer, old);
    const gone = () => {
      copy.remove();
    };
    reflow.to(copy, { opacity: 0, duration: LEAVE_SECONDS, onComplete: gone }, 0);
  }
  const waiting: Waiting = {
    looks: pours.map((p) => p.look),
    go: a.safe(() => {
      for (const { i } of pours) now.sauces[i] = sigs[i] ?? "";
      reveal(waiting);
      pourAll(
        pours.map((p) => ({ ...p, old: null })),
        reduced,
      );
    }),
  };
  state.pours = waiting;
}

/** A pick has landed or come to rest: starts what waited for it. */
export function wake(root: Element, arriving: Arrivals): void {
  const state = states.get(root);
  if (!state) return;
  for (const [i, move] of state.moves) {
    if (move.waits === null || arriving.get(move.waits)?.down === false) continue;
    if (state.shown) state.shown.poured[i] = move.to;
    move.go(`bowl:sauce-${String(i)}`);
  }
  if (!state.pours || arriving.size) return;
  const { go } = state.pours;
  state.pours = null;
  go();
}
