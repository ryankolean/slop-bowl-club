// The bowl's motion wiring (spec, Animation choreography, Cards and portions, Motion vocabulary):
// C7 entrances for new picks and sauces (after their images decode), the wedge reflow, the pile
// tween on a portion change, and the wobble when a step is full. Transform and opacity only.
// Sauce layers only ever get the C7 sauce entrance, so a goo filter applied after it (T25) is never
// animated by the bowl. Under reduced motion, layout and portion changes snap.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useRef, type RefObject } from "react";
import { wedgeCentroid, floorCentroid } from "../../art/layers.tsx";
import { pileScale } from "../../art/placement.ts";
import type { ManifestEntry } from "../../art/types.ts";
import type { Portion } from "../../contracts/domain.ts";
import { ENTRANCES, SAUCE_ENTRANCE, hold, play, release } from "../../motion/registry.ts";
import { startSteam } from "../../motion/steam.ts";
import type { MotionKey } from "../../motion/types.ts";
import type { LiveBowl, Rejection } from "../../state/types.ts";
import { MOTION } from "../../styles/tokens.ts";
import { reducedMotion } from "../Scrim/index.ts";
import type { BowlItem, WedgeItem } from "./items.ts";
import { reflowPlan } from "./reflow.ts";

gsap.registerPlugin(useGSAP);

const FLIP_SECONDS = MOTION.flip / 1000;
// The spec's wait before a pick plays with whatever has decoded (Ingredient art).
const DECODE_WAIT_MS = 300;

function decodeOne(src: string): Promise<void> {
  if (typeof Image === "undefined") return Promise.resolve();
  const img = new Image();
  img.src = src;
  return typeof img.decode === "function" ? img.decode().catch(() => undefined) : Promise.resolve();
}

/** Decodes the pile and atlas before an entrance, but never waits longer than 300 ms. */
export function decodeArt(art: ManifestEntry): Promise<void> {
  const srcs = [(art.pile ?? art.hero).src, ...(art.pieces ? [art.pieces.atlas.src] : [])];
  const wait = new Promise<void>((resolve) => setTimeout(resolve, DECODE_WAIT_MS));
  return Promise.race([Promise.all(srcs.map(decodeOne)).then(() => undefined), wait]);
}

function layerOf(root: Element, key: string): SVGGElement | null {
  return root.querySelector<SVGGElement>(`[data-key="${CSS.escape(key)}"]`);
}

type Seen = {
  items: Map<string, BowlItem>;
  wedges: WedgeItem[];
  sauces: string[];
  rejectionAt: number | null;
};

export function useBowlMotion(a: {
  scope: RefObject<SVGSVGElement | null>;
  items: BowlItem[];
  wedges: WedgeItem[];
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
    hold(item.key, layer);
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
        placements: item.placements,
        reduced,
      });
      play(item.key satisfies MotionKey, tl);
    });
    if (reducedMotion()) start();
    else void decodeArt(item.art).then(start);
  });

  useGSAP(
    () => {
      const root = a.scope.current;
      const prev = seen.current;
      seen.current = {
        items: new Map(a.items.map((i) => [i.key, i])),
        wedges: a.wedges,
        sauces: sauceSig,
        rejectionAt: a.rejection?.at ?? null,
      };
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
        if (!reduced && old.portion !== item.portion) tweenPortion(root, item, old.portion);
      }

      if (!reduced) {
        const tl = gsap.timeline();
        for (const move of reflowPlan(prev.wedges, a.wedges)) {
          const layer = layerOf(root, move.key);
          if (!layer) continue;
          const pile = layer.querySelector('[data-part="pile"]');
          if (pile) {
            tl.fromTo(
              pile,
              { rotation: move.pileFromDeg, svgOrigin: "500 500" },
              { rotation: 0, svgOrigin: "500 500", duration: FLIP_SECONDS, ease: "power2.out" },
              0,
            );
          }
          const pieces = layer.querySelectorAll('[data-part="piece"]');
          move.pieces.forEach(({ from, to }, i) => {
            const el = pieces[i];
            if (!el) return;
            tl.fromTo(
              el,
              { x: from.x, y: from.y, rotation: from.rot, svgOrigin: "0 0" },
              {
                x: to.x,
                y: to.y,
                rotation: to.rot,
                svgOrigin: "0 0",
                duration: FLIP_SECONDS,
                ease: "power2.out",
              },
              0,
            );
          });
        }
        if (tl.getChildren().length) play("bowl:reflow", tl);
      }

      sauceSig.forEach((sig, i) => {
        if (prev.sauces[i] === sig) return;
        const layer = root.querySelector<SVGGElement>(`[data-layer="sauce-${String(i)}"]`);
        const sauce = a.live.sauces[i];
        if (!layer || !sauce) return;
        play(
          `sauce:${i}` satisfies MotionKey,
          SAUCE_ENTRANCE[sauce.style](layer, sauce.color, reduced),
        );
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
        if (stage) {
          play(
            "bowl:wobble",
            gsap.timeline().to(stage, {
              keyframes: [{ rotation: -3 }, { rotation: 3 }, { rotation: -2 }, { rotation: 0 }],
              svgOrigin: "500 500",
              duration: 0.4,
            }),
          );
        }
      }
    },
    { scope: a.scope, dependencies: [itemSig, sauceSig.join("|"), a.rejection?.at] },
  );
}

// The pile's outer group grows from the old scale to the new one; the scaled group underneath
// already holds the new scale, so the tween ends at identity.
function tweenPortion(root: Element, item: BowlItem, from: Portion): void {
  const pile = layerOf(root, item.key)?.querySelector('[data-part="pile"]');
  if (!pile) return;
  const c = item.kind === "wedge" ? wedgeCentroid(item.wedge) : floorCentroid(item.half);
  const origin = `${String(c.x)} ${String(c.y)}`;
  gsap.fromTo(
    pile,
    { scale: pileScale(from) / pileScale(item.portion), svgOrigin: origin },
    { scale: 1, svgOrigin: origin, duration: FLIP_SECONDS, ease: "power2.out" },
  );
}
