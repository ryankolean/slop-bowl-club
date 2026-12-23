// The landing hero (spec, Goals 10; W01, D03): an archetype bowl that builds itself with the master
// replay, about 3 s, after first paint. The headline and buttons are the LCP element, so the bowl
// stays hidden until its images have loaded, takes one tiny, faint "seed" paint, and only then
// fades in at full size (see the effect). Skip, or a tap on empty space (the landing calls `finish`), jumps to the end. Under reduced motion
// it fades in already finished. The bowl is decorative: no part of it is a button.
import { useGSAP } from "@gsap/react";
import { useId, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import {
  Base,
  BowlPhoto,
  FoodClip,
  Steam,
  Surface,
  Topping,
  baseArtUnder,
} from "../../art/layers.tsx";
import { drawOrder, getArt } from "../../art/placement.ts";
import { DollopGloss, SauceStrokes } from "../../art/sauce.tsx";
import { BOWL } from "../../art/types.ts";
import type { Archetype } from "../../contracts/domain.ts";
import { liveBowl } from "../../lib/live.ts";
import { gsap } from "../../motion/gsap.ts";
import { prefersReducedMotion } from "../../motion/reduced.ts";
import { buildReplay } from "../../motion/replay.ts";
import { REDUCED_FADE_SECONDS, type Timeline } from "../../motion/types.ts";
import { floorItems, spotItems, type BowlItem } from "../Bowl/index.ts";
import styles from "./Hero.module.css";

gsap.registerPlugin(useGSAP);

/** Spec: "about 3 s". The replay caps at 4 s (C7), so the hero runs it a little faster. */
const HERO_SECONDS = 3;
const FADE_IN_SECONDS = 0.3;
/** The seed paint: small and faint enough to be invisible, but not opacity 0 (see the effect). */
const SEED_SCALE = 0.05;
const SEED_OPACITY = 0.01;
const SEED_FRAMES = 6;

/** Resolves once `src` is loaded and decoded, or has failed: either way it will not load later. */
function loadImage(src: string): Promise<void> {
  if (typeof Image === "undefined") return Promise.resolve();
  const img = new Image();
  img.src = src;
  return typeof img.decode === "function" ? img.decode().catch(() => undefined) : Promise.resolve();
}

export type HeroState = "waiting" | "playing" | "done";
export type HeroHandle = { finish: () => void };

export type HeroProps = {
  archetype: Archetype;
  ref?: Ref<HeroHandle>;
  /** Called when Skip finished the build, so the page can move focus off the hidden button. */
  onSkipped?: () => void;
};

export function Hero({ archetype, ref, onSkipped }: HeroProps) {
  const { bowl, name } = archetype;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const motion = useRef<{ master: Timeline; fade: Timeline; shown: boolean } | null>(null);
  const [state, setState] = useState<HeroState>("waiting");
  // Read once: under reduced motion Skip never shows, not even for the first frame.
  const [reduced] = useState(prefersReducedMotion);

  const floors = useMemo(() => floorItems(bowl), [bowl]);
  const spots = useMemo(() => spotItems(bowl), [bowl]);
  const sauces = useMemo(() => liveBowl(bowl).sauces.slice(0, 2), [bowl]);

  const finish = () => {
    const m = motion.current;
    if (!m) return;
    m.master.progress(1);
    setState("done");
    // Still loading its photos: the bowl stays hidden and shows, finished, after the seed paint.
    if (!m.shown) return;
    if (box.current) gsap.set(box.current, { scale: 1 });
    m.fade.progress(1);
  };
  useImperativeHandle(ref, () => ({ finish }));

  useGSAP(
    () => {
      const layers = svg.current;
      const host = box.current;
      if (!layers || !host) return;
      // Before paint: hidden, and every layer at its replay from-state.
      const fade = gsap.timeline({ paused: true }).fromTo(
        host,
        { opacity: SEED_OPACITY },
        {
          opacity: 1,
          duration: reduced ? REDUCED_FADE_SECONDS : FADE_IN_SECONDS,
          // Stays at its inline opacity 0 until the seed paint below.
          immediateRender: false,
        },
      );
      // The replay built directly, not through the registry's masterReplay: the registry keeps one
      // "replay" for the Build page and finishes the previous one when the next starts, which
      // would reach into this bowl. The landing unmounts on navigation, so nothing needs
      // finishAll() to reach it.
      const master = buildReplay(layers, bowl, { maxSeconds: 4, reduced });
      let live = true;
      if (!reduced) {
        master.pause(0);
        master.timeScale(Math.max(1, master.duration() / HERO_SECONDS));
        master.add(() => {
          if (live) setState("done");
        }, master.duration());
      }
      const m = { master, fade, shown: false };
      motion.current = m;

      let frame = 0;
      const afterFrames = (n: number, fn: () => void) => {
        frame = requestAnimationFrame(() => {
          if (n > 1) afterFrames(n - 1, fn);
          else fn();
        });
      };
      const srcs = new Set(
        Array.from(layers.querySelectorAll("image"), (img) => img.getAttribute("href") ?? ""),
      );
      srcs.delete("");
      // Every photo loaded and decoded first, with no time cap: an image that finished loading
      // after the seed paint below would be measured for LCP at its full size.
      void Promise.all(Array.from(srcs, loadImage)).then(() => {
        if (!live) return;
        // The seed paint: browsers size an element's LCP candidate at its first visible paint, and
        // skip it while its opacity is 0. A few frames tiny and all but transparent, then full
        // size, so the bowl never outranks the headline and buttons. WebKit paints the bowl's
        // own <image> elements a few frames after the decode above, hence several frames.
        gsap.set(host, { opacity: SEED_OPACITY, scale: SEED_SCALE });
        afterFrames(SEED_FRAMES, () => {
          m.shown = true;
          gsap.set(host, { scale: 1 });
          fade.play();
          if (reduced || master.progress() === 1) {
            setState("done");
            return;
          }
          setState("playing");
          master.play();
        });
      });
      return () => {
        live = false;
        cancelAnimationFrame(frame);
        motion.current = null;
      };
    },
    { scope: root },
  );

  const dollops = sauces.filter((s) => s.style === "dollop").length;
  const drawn = drawOrder(spots.map((i) => i.spot)).flatMap((n) => spots[n] ?? []);
  const glossId = `${uid}-gloss`;
  const clipId = (i: BowlItem) => `${uid}-clip-${i.key.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <div ref={root} className={styles["hero"]} data-testid="hero" data-state={state}>
      <div
        ref={box}
        className={styles["bowl"]}
        data-testid="hero-bowl"
        style={{ opacity: 0 }}
        role="img"
        aria-label={`A ${name.toLowerCase()} bowl`}
      >
        <svg
          ref={svg}
          viewBox={`0 0 ${String(BOWL.size)} ${String(BOWL.size)}`}
          className={styles["svg"]}
          aria-hidden="true"
          data-testid="hero-svg"
        >
          <defs>
            <DollopGloss id={glossId} />
          </defs>
          <Surface />
          <BowlPhoto art={getArt("bowl")} />
          <FoodClip id={`${uid}-food`} />
          <g data-part="food" clipPath={`url(#${uid}-food)`}>
            {floors.map((i) => (
              <g
                key={i.key}
                data-layer={`floor-${String(i.index)}`}
                data-item={i.id}
                data-portion={i.portion}
              >
                <Base clipId={clipId(i)} half={i.half} art={i.art} />
              </g>
            ))}
            {drawn.map((i) => (
              <g
                key={i.key}
                data-layer={`wedge-${String(i.index)}`}
                data-item={i.id}
                data-portion={i.portion}
              >
                <Topping
                  clipId={clipId(i)}
                  spot={i.spot}
                  portion={i.portion}
                  art={i.art}
                  base={baseArtUnder(
                    i.spot,
                    floors.map((b) => b.art),
                  )}
                />
              </g>
            ))}
            {sauces.map((s, i) => (
              <g key={`sauce-${String(i)}`} data-layer={`sauce-${String(i)}`}>
                <SauceStrokes
                  index={i}
                  style={s.style}
                  color={s.color}
                  bothDollops={dollops === 2}
                  glossId={glossId}
                  idPrefix={`${uid}-sauce-${String(i)}`}
                />
              </g>
            ))}
          </g>
          <Steam />
          {/* T60: transient set-down effects (motion/effects.ts); never in an export. */}
          <g data-fx-host="" pointerEvents="none" />
        </svg>
      </div>
      <button
        type="button"
        className={`${styles["skipButton"]} frame-pill`}
        data-testid="hero-skip"
        hidden={reduced || state === "done"}
        onClick={() => {
          finish();
          onSkipped?.();
        }}
      >
        Skip
      </button>
    </div>
  );
}
