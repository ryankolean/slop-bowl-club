// Servings stepper on the Reveal (spec: Portions and grams, goal 16): 1 to 7, scales every amount
// and the grocery list. Not part of the share code. C9 has no props type for it, so it lives here.
import { SERVINGS } from "../../contracts/constants.ts";
import styles from "./ServingsStepper.module.css";

export type ServingsStepperProps = { value: number; onChange: (n: number) => void };

export const servingsText = (n: number): string => `${n} ${n === 1 ? "serving" : "servings"}`;

export function ServingsStepper({ value, onChange }: ServingsStepperProps) {
  const step = (d: number) => {
    const n = value + d;
    if (n >= SERVINGS.min && n <= SERVINGS.max) onChange(n);
  };
  return (
    <div
      role="group"
      aria-label="Servings"
      className={`${styles["stepper"]} frame-pill`}
      data-testid="servings"
    >
      <button
        type="button"
        className={styles["btn"]}
        aria-label="Fewer servings"
        disabled={value <= SERVINGS.min}
        data-testid="servings-less"
        onClick={() => {
          step(-1);
        }}
      >
        <span aria-hidden="true">−</span>
      </button>
      <output aria-live="polite" className={styles["value"]} data-testid="servings-value">
        {servingsText(value)}
      </output>
      <button
        type="button"
        className={styles["btn"]}
        aria-label="More servings"
        disabled={value >= SERVINGS.max}
        data-testid="servings-more"
        onClick={() => {
          step(1);
        }}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
