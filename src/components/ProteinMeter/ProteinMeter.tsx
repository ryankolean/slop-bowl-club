// Live protein meter under the bowl (spec feature 12): a bar that fills with protein grams, ticks at
// 20 / 30 / 40 g, and small kcal, carbs and fat counters. Numbers count up with a GSAP tween; the
// counting text is aria-hidden and the stable values live in the meter's aria attributes and in
// visually hidden text, so screen readers only ever hear the final number.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useRef } from "react";
import { createFeedback } from "../../audio/feedback.ts";
import type { Macros } from "../../contracts/domain.ts";
import type { ProteinMeterProps } from "../../contracts/ui.ts";
import { roundMacros } from "../../lib/macros.ts";
import { play } from "../../motion/registry.ts";
import { getPlatform } from "../../platform/index.ts";
import styles from "./ProteinMeter.module.css";

gsap.registerPlugin(useGSAP);

export const METER_MAX = 50;
export const METER_TICKS = [20, 30, 40] as const;

// Count-up plus the tick pop stay under the spec's 600 ms signature-beat cap.
const COUNT_SECONDS = 0.4;
const POP_SECONDS = 0.1;

type Counted = "protein" | "kcal" | "carbs" | "fat";
const COUNTED: Counted[] = ["protein", "kcal", "carbs", "fat"];

export function meterText(protein: number): string {
  const grams = `${protein} ${protein === 1 ? "gram" : "grams"} protein`;
  const passed = METER_TICKS.filter((t) => protein >= t).at(-1);
  return passed === undefined ? grams : `${grams}, past the ${passed} gram mark`;
}

function reducedMotion(): boolean {
  if (document.documentElement.dataset["reducedMotion"] === "true") return true;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** How far the full-width fill slides left, in percent of itself: sliding keeps its drawn end. */
const fillSlide = (protein: number): number =>
  (Math.min(protein, METER_MAX) / METER_MAX) * 100 - 100;

export function ProteinMeter({ macros }: ProteinMeterProps) {
  const r = roundMacros(macros);
  const scope = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const counts = useRef<Partial<Record<Counted, HTMLSpanElement | null>>>({});
  const shown = useRef<Macros | null>(null);

  useGSAP(
    () => {
      const from = shown.current;
      shown.current = r;
      const write = (v: Pick<Macros, Counted>): void => {
        for (const k of COUNTED) {
          const el = counts.current[k];
          if (el) el.textContent = String(Math.round(v[k]));
        }
      };
      const xPercent = fillSlide(r.protein);
      const crossed = from ? METER_TICKS.filter((t) => from.protein < t && r.protein >= t) : [];
      // Through feedback, so the sound toggle mutes it.
      if (crossed.length > 0) createFeedback(getPlatform()).beat("pop");

      if (!from || reducedMotion()) {
        // Finish any running count first, so its last frame cannot overwrite these values.
        play("meter", gsap.timeline());
        write(r);
        gsap.set(fill.current, { xPercent });
        return;
      }

      const counter = { protein: from.protein, kcal: from.kcal, carbs: from.carbs, fat: from.fat };
      const tl = gsap.timeline();
      tl.to(
        counter,
        {
          protein: r.protein,
          kcal: r.kcal,
          carbs: r.carbs,
          fat: r.fat,
          duration: COUNT_SECONDS,
          ease: "power2.out",
          onUpdate: () => {
            write(counter);
          },
        },
        0,
      );
      tl.to(fill.current, { xPercent, duration: COUNT_SECONDS, ease: "power2.out" }, 0);
      for (const t of crossed) {
        tl.fromTo(
          `[data-pop="${t}"]`,
          { scale: 1 },
          { scale: 1.8, duration: POP_SECONDS, ease: "power1.out", yoyo: true, repeat: 1 },
          COUNT_SECONDS - POP_SECONDS,
        );
      }
      play("meter", tl);
    },
    { scope, dependencies: [r.protein, r.kcal, r.carbs, r.fat] },
  );

  const counter = (k: Counted) => (
    <span
      aria-hidden="true"
      className={styles["num"]}
      data-testid={k === "protein" ? "protein-meter-count" : `protein-meter-${k}-count`}
      ref={(el) => {
        counts.current[k] = el;
      }}
    />
  );

  // Layout follows W03: the bar spans the width, with protein below it on the left and the
  // kcal / C / F counters on the right.
  return (
    <div className={styles["meter"]} data-testid="protein-meter" ref={scope}>
      <div
        role="meter"
        aria-label="Protein"
        aria-valuemin={0}
        aria-valuemax={Math.max(METER_MAX, r.protein)}
        aria-valuenow={r.protein}
        aria-valuetext={meterText(r.protein)}
        className={styles["main"]}
        data-testid="protein-meter-value"
      >
        <div aria-hidden="true" className={styles["bar"]}>
          <div className={`${styles["track"]} frame-track`}>
            <div
              className={`${styles["fill"]} frame-fill`}
              data-testid="protein-meter-fill"
              ref={fill}
            />
          </div>
          {METER_TICKS.map((t) => (
            <span
              key={t}
              className={styles["tick"]}
              data-reached={String(r.protein >= t)}
              data-testid={`protein-meter-tick-${t}`}
              style={{ left: `${(t / METER_MAX) * 100}%` }}
            >
              <span className={styles["mark"]} data-pop={t} />
            </span>
          ))}
        </div>
        <span className={styles["protein"]}>
          {counter("protein")}
          <span aria-hidden="true" className={styles["unit"]}>
            g protein
          </span>
        </span>
      </div>
      <p className={styles["side"]}>
        <span data-testid="protein-meter-kcal">
          {counter("kcal")}
          <span aria-hidden="true"> kcal</span>
          <span className={styles["sr"]}>{r.kcal} kcal</span>
        </span>
        <span data-testid="protein-meter-carbs">
          <span aria-hidden="true"> / C </span>
          {counter("carbs")}
          <span className={styles["sr"]}>{r.carbs} g carbs</span>
        </span>
        <span data-testid="protein-meter-fat">
          <span aria-hidden="true"> / F </span>
          {counter("fat")}
          <span className={styles["sr"]}>{r.fat} g fat</span>
        </span>
      </p>
    </div>
  );
}
