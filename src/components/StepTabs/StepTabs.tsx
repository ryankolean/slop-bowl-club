// The four step tabs (spec, Focus management; F01 and F02). Manual activation: arrows, Home and
// End move focus, Enter, Space or a click selects. The page moves focus to the step heading on a
// step change, which would cut an arrow run short if arrows selected.
import { useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { SELECTION } from "../../contracts/constants.ts";
import type { Bowl, BuilderStep } from "../../contracts/domain.ts";
import type { StepTabsProps } from "../../contracts/ui.ts";
import styles from "./StepTabs.module.css";

export const STEPS: readonly BuilderStep[] = ["base", "protein", "veg", "sauce"];

export const STEP_LABEL: Record<BuilderStep, string> = {
  base: "Base",
  protein: "Protein",
  veg: "Veggies",
  sauce: "Sauce",
};

/** The id of the step tabpanel (the card grid) every tab controls. */
export const STEP_PANEL_ID = "step-panel";

export function stepTabId(step: BuilderStep): string {
  return `step-tab-${step}`;
}

function count(bowl: Bowl, step: BuilderStep): number {
  return step === "sauce" ? bowl.sauces.length : bowl[step].length;
}

/** The brush stroke under the active tab; the caller's class places it. */
export function TabStroke({ className }: { className?: string | undefined }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-stroke=""
      className={`${styles["ink"]} ${className ?? ""}`}
      viewBox="0 0 100 6"
      preserveAspectRatio="none"
    >
      <path d="M1.4 2.6C14 1.2 31 1.5 48 2 66 2.5 83 .7 97.4 1.3c1.6.1 1.7 1.9.1 2.2C84 5.4 67 4.4 49 4.6 32 4.8 16 5.7 2 5.1.3 5 .1 2.8 1.4 2.6z" />
    </svg>
  );
}

export function StepTabs({ step, bowl, onStep }: StepTabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // The roving tab stop while focus is inside the list; null means "the selected tab".
  const [focused, setFocused] = useState<number | null>(null);
  const selected = STEPS.indexOf(step);
  const stop = focused ?? selected;

  const moveTo = (i: number) => {
    const n = STEPS.length;
    const next = ((i % n) + n) % n;
    setFocused(next);
    refs.current[next]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const target = STEPS[i];
    switch (e.key) {
      case "ArrowRight":
        moveTo(i + 1);
        break;
      case "ArrowLeft":
        moveTo(i - 1);
        break;
      case "Home":
        moveTo(0);
        break;
      case "End":
        moveTo(STEPS.length - 1);
        break;
      case "Enter":
      case " ":
        if (target) onStep(target);
        setFocused(null);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setFocused(null);
  };

  return (
    <div
      role="tablist"
      aria-label="Steps"
      className={styles["tabs"]}
      data-testid="tabs"
      onBlur={onBlur}
    >
      {STEPS.map((s, i) => {
        const n = count(bowl, s);
        const current = s === step;
        const done = !current && n > 0 && n >= SELECTION[s].min;
        return (
          <button
            key={s}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={stepTabId(s)}
            aria-selected={current}
            aria-controls={STEP_PANEL_ID}
            tabIndex={i === stop ? 0 : -1}
            className={styles["tab"]}
            data-testid={`tab-${s}`}
            onKeyDown={(e) => {
              onKeyDown(e, i);
            }}
            onClick={() => {
              setFocused(null);
              onStep(s);
            }}
          >
            {done && (
              <span className={styles["check"]} aria-hidden="true" data-testid={`tab-${s}-done`}>
                ✓
              </span>
            )}
            <span className={styles["label"]}>{STEP_LABEL[s]}</span>
            {done && <span className={styles["hidden"]}>, done</span>}
            {current && n > 0 && (
              <span className={styles["count"]} data-testid={`tab-${s}-count`}>
                {n}/{SELECTION[s].max}
              </span>
            )}
            {current && <TabStroke className={styles["stroke"]} />}
          </button>
        );
      })}
    </div>
  );
}
