// The bowl's motion wiring (spec, Animation choreography, Cards and portions, Motion vocabulary):
// C7 entrances for new picks and sauces (after their images decode), the spot reflow (a new
// topping is set down as the others finish gliding), the portion tween on a portion change, and
// the wobble and portion flash when a step is full, and the bowl-full beat when veg reaches its
// limit (T60). Transform and opacity only.
// A sauce that is new is poured; one whose topping moved, grew or left glides after it in the same reflow.
// Under reduced motion, layout and portion changes snap.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useRef, type RefObject } from "react";
import { baseArtUnder, fmt, poseTransform } from "../../art/geometry.ts";
import { pileScale } from "../../art/placement.ts";
import { BOWL, type ManifestEntry } from "../../art/types.ts";
import type { Portion } from "../../contracts/domain.ts";
import { SELECTION } from "../../contracts/constants.ts";
import { bowlFull } from "../../motion/effects.ts";
import {
  ENTRANCES,
  SAUCE_ENTRANCE,
  finishEntrances,
  finishPours,
  hold,
  play,
  release,
} from "../../motion/registry.ts";
import { startSteam } from "../../motion/steam.ts";
import type { MotionKey } from "../../motion/types.ts";
import type { LiveBowl, Rejection } from "../../state/types.ts";
import { reducedMotion } from "../Scrim/index.ts";
import type { BowlItem, SpotItem } from "./items.ts";
import { reflowPlan } from "./reflow.ts";

gsap.registerPlugin(useGSAP);

// Guide section 6, Reflow: the others glide to their new spots over 300 ms.
const FLIP_SECONDS = 0.3;
// Guide section 6: portion change about 250 ms, limit wobble 360 ms.
const PORTION_SECONDS = 0.25;
const WOBBLE_SECONDS = 0.36;
// The spec's wait before a pick plays with whatever has decoded (Ingredient art).
const DECODE_WAIT_MS = 300;

function decodeOne(src: string): Promise<void> {
  if (typeof Image === "undefined") return Promise.resolve();
  const img = new Image();
  img.src = src;
  return typeof img.decode === "function" ? img.decode().catch(() => undefined) : Promise.resolve();
}

/** Decodes the portion or base image before an entrance, but never waits longer than 300 ms. */
export function decodeArt(art: ManifestEntry): Promise<void> {
  const src = (art.portion ?? art.base ?? art.hero).src;
  const wait = new Promise<void>((resolve) => setTimeout(resolve, DECODE_WAIT_MS));
  return Promise.race([decodeOne(src), wait]);
}

function layerOf(root: Element, key: string): SVGGElement | null {
  return root.querySelector<SVGGElement>(`[data-key="${CSS.escape(key)}"]`);
}

type Seen = {
  items: Map<string, BowlItem>;
  spots: SpotItem[];
  sauces: string[];
  poured: Poured[];
  rejectionAt: number | null;
};

/**
 * Tweens a spot's or pose's transform by writing the same attribute the static bowl renders, from
 * plain numbers. GSAP's own SVG transforms would reparse the `rotate() scale()` React wrote and
 * carry a translation through each origin change, leaving a portion off its spot after a quick
 * repick (rapid-taps.spec.ts); at progress 1 this writes exactly the static string, and an empty one
 * means the static bowl has no transform there.
 */
function tweenAttr<T extends Record<string, number>>(
  el: Element,
  from: T,
  to: T,
  write: (v: T) => string,
  vars: { duration: number; ease: string },
): gsap.core.Tween {
  const v = { ...from };
  const draw = () => {
    const t = write(v);
    if (t) el.setAttribute("transform", t);
    else el.removeAttribute("transform");
  };
  draw();
  return gsap.fromTo(v, { ...from }, { ...to, ...vars, onUpdate: draw });
}

const at = (v: { x: number; y: number }) => `translate(${fmt(v.x)} ${fmt(v.y)})`;
const posed = (rot: number) => (v: { s: number }) => poseTransform(rot, v.s);
const grown = (v: { s: number }) => (v.s === 1 ? "" : `scale(${fmt(v.s)})`);

/**
 * Tweens a topping from an old size to the one it is drawn at. The food scales on its pose; its contact
 * shadow and front strip lie outside the pose, already drawn at the new size, so they scale by the same
 * ratio down to nothing. `from` and `to` are pose scales.
 */
function tweenSize(
  layer: Element,
  rot: number,
  from: number,
  to: number,
  vars: { duration: number; ease: string },
): gsap.core.Tween[] {
  const pose = layer.querySelector('[data-part="pose"]');
  if (!pose) return [];
  const ground = layer.querySelectorAll('[data-part="shadow"], [id$="-front"] > path');
  return [
    tweenAttr(pose, { s: from }, { s: to }, posed(rot), vars),
    ...Array.from(ground, (el) => tweenAttr(el, { s: from / to }, { s: 1 }, grown, vars)),
  ];
}

// Each bowl's latest reflow. A new topping's entrance waits for it to end (guide, Reflow), so the
// newcomer sets down into a ring that has already made room. Kept outside React: it is motion
// state, never read while rendering.
const reflows = new WeakMap<Element, gsap.core.Timeline>();

/** Seconds left in the bowl's running reflow; 0 when none runs (or finishAll ended it). */
function reflowLeft(root: Element | null): number {
  const tl = root ? reflows.get(root) : undefined;
  return tl?.isActive() ? tl.duration() - tl.time() : 0;
}

// Each bowl's bases that are drawn but have not landed, by key, with their layer. The strip of base in
// front of a topping's foot is drawn with the topping, so it would show before its base does.
const arrivals = new WeakMap<Element, Map<string, Element>>();

function arrivalsOf(layer: SVGGElement): Map<string, Element> | undefined {
  const root = layer.ownerSVGElement;
  if (!root) return undefined;
  const map = arrivals.get(root) ?? new Map<string, Element>();
  arrivals.set(root, map);
  return map;
}

/**
 * Holds a front strip back while any of the `bases` it is drawn from has not landed, else shows it. By
 * `visibility`, since the topping's own entrance sets the strip's opacity.
 */
function holdStrip(strip: Element, bases: readonly string[], arriving: Map<string, Element>): void {
  const waits = bases.filter((b) => arriving.has(b));
  if (waits.length) {
    strip.setAttribute("visibility", "hidden");
    strip.setAttribute("data-waits", waits.join(" "));
  } else {
    strip.removeAttribute("visibility");
    strip.removeAttribute("data-waits");
  }
}

/** Holds back the front strips whose bases have not all landed, and shows all the others. */
function syncStrips(root: Element, items: readonly BowlItem[]): void {
  const arriving = arrivals.get(root);
  if (!arriving) return;
  const bases = items.filter((i) => i.kind === "floor").map((i) => i.key);
  for (const key of arriving.keys()) if (!bases.some((b) => b === key)) arriving.delete(key);
  for (const item of items) {
    if (item.kind !== "spot") continue;
    const strip = layerOf(root, item.key)?.querySelector('[data-part="front"]');
    if (!strip) continue;
    // Over the seam it is drawn as a group with an image of each base (Topping), else as one image.
    const under = baseArtUnder(item.spot, bases);
    const from = strip.children.length > 1 ? bases : bases.filter((b) => b === under);
    holdStrip(strip, from, arriving);
  }
}

/** A base has landed: the strips that waited for it alone show. */
function landed(key: string, layer: SVGGElement): void {
  const arriving = arrivalsOf(layer);
  // Not when the base was removed and picked again meanwhile: the new layer has yet to land.
  if (arriving?.get(key) !== layer) return;
  arriving.delete(key);
  for (const strip of layer.ownerSVGElement?.querySelectorAll("[data-waits]") ?? [])
    holdStrip(strip, strip.getAttribute("data-waits")?.split(" ") ?? [], arriving);
}

/** A sauce as the static bowl draws it: its place, its shape, and a copy to pour the next one over. */
type Poured = { at: string; shape: string; look: SVGElement };

type Glide = { last: string; to: string };
// Where a gliding sauce was last put and where it is going, by its drawn group: how a place that React
// has just written is told from one a glide wrote.
const glides = new WeakMap<Element, Glide>();

function sauceLayer(root: Element, i: number): SVGGElement | null {
  return root.querySelector<SVGGElement>(`[data-layer="sauce-${String(i)}"]`);
}

/** Reads the sauces back as React has just drawn them, ending any pour or glide still on them. */
function readPoured(root: Element, count: number): Poured[] {
  finishPours();
  const looks = Array.from({ length: count }, (_, i) => {
    const look = sauceLayer(root, i)?.querySelector<SVGElement>("[data-look]");
    if (!look) return null;
    const now = look.getAttribute("transform") ?? "";
    const glide = glides.get(look);
    return { look, at: glide?.last === now ? glide.to : now };
  });
  reflows.get(root)?.progress(1);
  return looks.flatMap((drawn) => {
    if (!drawn) return [];
    const { look, at } = drawn;
    // A glide that was running has just written its own end.
    if (look.getAttribute("transform") !== at) look.setAttribute("transform", at);
    glides.delete(look);
    const shape = `${look.dataset["look"] ?? ""} ${look.dataset["pool"] ?? ""}`;
    return [{ at, shape, look: look.cloneNode(true) as SVGElement }];
  });
}

/** Tweens `draw` from 0 to 1. Its end is drawn by value, so it leaves exactly what `draw(1)` writes. */
function tweenShare(draw: (p: number) => void, duration: number, ease: string): gsap.core.Tween {
  const v = { p: 0 };
  draw(0);
  return gsap.to(v, {
    p: 1,
    duration,
    ease,
    onUpdate: () => {
      draw(v.p);
    },
  });
}

/** Shows a share of the opacity `el` is drawn with; the whole of it leaves no style behind. */
function setShare(el: SVGElement, share: number): void {
  el.style.opacity = share < 1 ? String(share * Number(el.getAttribute("opacity") ?? 1)) : "";
  if (!el.getAttribute("style")) el.removeAttribute("style");
}

const PLACE = /-?[\d.]+/g;

/**
 * A sauce already in the bowl, from where it lay to where it lies now. Its outline cannot morph, so where a
 * pool came, went or changed sides, what is new fades in on the way.
 */
function glideSauce(layer: SVGGElement, from: Poured, to: Poured) {
  const look = layer.querySelector<SVGElement>("[data-look]");
  if (!look) return null;
  const a = (from.at.match(PLACE) ?? []).map(Number);
  const b = (to.at.match(PLACE) ?? []).map(Number);
  const between = (i: number, p: number) => fmt((a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * p);
  const glide: Glide = { last: from.at, to: to.at };
  glides.set(look, glide);
  const whole = /puddle/.test(from.shape + to.shape);
  const fresh = Array.from(look.querySelectorAll<SVGElement>(":scope > [data-part]")).filter(
    (el) => whole || /shade|pool|highlight/.test(el.dataset["part"] ?? ""),
  );
  return (p: number) => {
    glide.last =
      p < 1 ? `translate(${between(0, p)} ${between(1, p)}) scale(${between(2, p)})` : to.at;
    look.setAttribute("transform", glide.last);
    if (from.shape !== to.shape) for (const el of fresh) setShare(el, p);
  };
}

/** The sauce this one replaces stays under it until the new one covers the food, so none of it flashes bare. */
function pourOver(layer: SVGGElement, old: SVGElement, tl: gsap.core.Timeline): void {
  for (const el of [old, ...old.querySelectorAll<SVGElement>("*")]) {
    for (const name of ["data-part", "data-look", "data-pool", "data-color", "class"])
      el.removeAttribute(name);
  }
  old.setAttribute("data-under", "");
  layer.querySelector("[data-look]")?.before(old);
  const seconds = tl.duration();
  tl.to(old, { opacity: 0, duration: seconds * 0.35, ease: "power1.in" }, seconds * 0.55);
  // At the end by whatever way it comes: played out, jumped to, or thrown away.
  const gone = () => {
    old.remove();
  };
  tl.eventCallback("onComplete", gone);
  tl.eventCallback("onInterrupt", gone);
}

export function useBowlMotion(a: {
  scope: RefObject<SVGSVGElement | null>;
  items: BowlItem[];
  spots: SpotItem[];
  live: LiveBowl;
  rejection: Rejection | null;
}): void {
  const seen = useRef<Seen | null>(null);
  const sauceSig = a.live.sauces.map((s) => `${s.style}:${s.color}:${s.name}`);
  const itemSig = a.items.map((i) => `${i.key}@${i.kind}${i.index}/${i.portion}`).join("|");

  const { contextSafe } = useGSAP({ scope: a.scope });

  // The idle steam loop (T25), in this scope so it stops when the bowl unmounts.
  useGSAP(
    () => {
      startSteam(a.scope.current?.querySelector('[data-layer="steam"]') ?? null, reducedMotion());
    },
    { scope: a.scope },
  );

  // A new layer is held hidden (before paint) until its entrance starts, so it never shows its end
  // state during the decode wait. Reduced motion has no wait: its fade starts on the first frame.
  const enter = contextSafe((item: BowlItem, layer: SVGGElement) => {
    if (item.kind === "floor") arrivalsOf(layer)?.set(item.key, layer);
    hold(item.key, layer, () => {
      landed(item.key, layer);
    });
    const start = contextSafe(() => {
      const now = a.scope.current ? layerOf(a.scope.current, item.key) : null;
      const reduced = reducedMotion();
      // Skipped when the hold was cleared meanwhile (removed, finishAll, or a later pick's entrance).
      if (!now || !release(item.key, now, reduced)) return;
      const tl = ENTRANCES[item.form]({
        layer: now,
        itemId: item.id,
        form: item.form,
        portion: item.portion,
        spot: item.kind === "spot" ? item.spot : null,
        reduced,
      });
      // The reduced fade "lands" at its start, so there the strips wait for its end.
      if (item.kind === "floor") tl.call(landed, [item.key, now], reduced ? "settle" : "land");
      const wait = reduced ? 0 : reflowLeft(a.scope.current);
      if (wait > 0) tl.delay(wait);
      play(item.key satisfies MotionKey, tl);
    });
    if (reducedMotion()) start();
    else void decodeArt(item.art).then(start);
  });

  useGSAP(
    () => {
      const root = a.scope.current;
      const prev = seen.current;
      const now: Seen = {
        items: new Map(a.items.map((i) => [i.key, i])),
        spots: a.spots,
        sauces: sauceSig,
        poured: prev?.poured ?? [],
        rejectionAt: a.rejection?.at ?? null,
      };
      seen.current = now;
      // A running glide or pour ends before anything new is drawn over it, or it would write its old
      // sizes and places last. A full step's wobble changes neither, and lets them run on.
      const moves = prev ? reflowPlan(prev.spots, a.spots) : [];
      if (
        root &&
        (!prev ||
          moves.length > 0 ||
          a.items.some((i) => prev.items.get(i.key)?.portion !== i.portion) ||
          a.spots.length !== prev.spots.length ||
          sauceSig.join("|") !== prev.sauces.join("|"))
      ) {
        now.poured = readPoured(root, sauceSig.length);
      }
      // The first render shows the bowl as it is; replays are T25's masterReplay.
      if (!root || !prev) return;
      const reduced = reducedMotion();

      for (const item of a.items) {
        const old = prev.items.get(item.key);
        if (!old) {
          const layer = layerOf(root, item.key);
          if (layer) enter(item, layer);
          continue;
        }
        if (old.portion !== item.portion) {
          finishEntrances();
          if (!reduced) tweenPortion(root, item, old.portion);
        }
      }

      syncStrips(root, a.items);

      // Bowl full (design section 3): a veg pick that brings veg to its limit. Not the protein limit.
      const veg = a.items.filter((i) => i.step === "veg");
      if (veg.length === SELECTION.veg.max && veg.some((i) => !prev.items.has(i.key))) {
        const full = bowlFull(root, reduced);
        if (full) play("bowl:full", full);
      }

      // Where each sauce was before: a sauce keeps its look and mix when the one before it is removed.
      const was = sauceSig.map((sig, i) => (prev.sauces[i] === sig ? i : prev.sauces.indexOf(sig)));

      if (!reduced) {
        const tl = gsap.timeline();
        const ease = "power2.out";
        for (const move of moves) {
          const layer = layerOf(root, move.key);
          const spot = layer?.querySelector('[data-part="spot"]');
          const now = a.spots.find((i) => i.key === move.key);
          if (!layer || !spot || !now) continue;
          const flip = { duration: FLIP_SECONDS, ease };
          tl.add(tweenAttr(spot, { x: move.from.x, y: move.from.y }, move.to, at, flip), 0);
          const from = pileScale(prev.items.get(move.key)?.portion ?? now.portion) * move.fromSize;
          tl.add(tweenSize(layer, move.rot, from, pileScale(now.portion), flip), 0);
        }
        // With its topping: over the reflow, or over a portion change that moves nothing else.
        const seconds = moves.length ? FLIP_SECONDS : PORTION_SECONDS;
        now.poured.forEach((to, i) => {
          const from = prev.poured[was[i] ?? -1];
          const layer = sauceLayer(root, i);
          if (!from || !layer || (from.at === to.at && from.shape === to.shape)) return;
          const draw = glideSauce(layer, from, to);
          if (draw) tl.add(tweenShare(draw, seconds, ease), 0);
        });
        if (tl.getChildren().length) {
          reflows.set(root, tl);
          play("bowl:reflow", tl);
        }
      }

      was.forEach((before, i) => {
        if (before >= 0) return;
        const layer = sauceLayer(root, i);
        const sauce = a.live.sauces[i];
        if (!layer || !sauce) return;
        const pour = SAUCE_ENTRANCE[sauce.style](layer, sauce.color, reduced);
        const old = prev.poured[i];
        // Not when the old one has only moved to the other slot: it is still in the bowl.
        if (old && !reduced && !was.includes(i)) pourOver(layer, old.look, pour);
        play(`sauce:${i}` satisfies MotionKey, pour);
      });

      const r = a.rejection;
      if (
        r &&
        r.at !== prev.rejectionAt &&
        r.reason === "full" &&
        r.target.kind === "step" &&
        !reduced
      ) {
        const stage = root.querySelector('[data-part="stage"]');
        const full = r.target.step;
        // The full step's portions flash once (spec, Goal 15: the veg portions on a 5th veg).
        const flash = a.items
          .filter((i) => i.kind === "spot" && i.step === full)
          .map((i) => layerOf(root, i.key)?.querySelector('[data-part="lift"]'))
          .filter((el): el is Element => el != null);
        const tl = gsap.timeline();
        if (stage) {
          tl.to(
            stage,
            {
              keyframes: [{ rotation: -4 }, { rotation: 4 }, { rotation: -2 }, { rotation: 0 }],
              // It rocks on its foot, over a table shadow that stays put.
              svgOrigin: `${fmt(BOWL.cx)} ${fmt(BOWL.image.foot)}`,
              smoothOrigin: false,
              duration: WOBBLE_SECONDS,
            },
            0,
          );
        }
        if (flash.length) {
          tl.to(
            flash,
            {
              keyframes: [{ opacity: 0.45 }, { opacity: 1 }],
              duration: WOBBLE_SECONDS,
              ease: "power1.inOut",
            },
            0,
          );
        }
        if (tl.getChildren().length) play("bowl:wobble", tl);
      }
    },
    { scope: a.scope, dependencies: [itemSig, sauceSig.join("|"), a.rejection?.at] },
  );
}

// The portion grows from the old Portion scale to the new one, ending where the static bowl draws it.
function tweenPortion(root: Element, item: BowlItem, from: Portion): void {
  if (item.kind !== "spot") return;
  const layer = layerOf(root, item.key);
  if (!layer) return;
  tweenSize(layer, item.spot.rot, pileScale(from), pileScale(item.portion), {
    duration: PORTION_SECONDS,
    ease: "power2.out",
  });
}
