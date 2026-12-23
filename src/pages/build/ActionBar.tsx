// The thumb-zone action bar (spec, Steps and selection rules): the step counter, the "Reveal" text
// button once every minimum is met, and Next (or "Reveal my bowl" on the Sauce step).
import { STEP_LABEL, STEPS } from "../../components/StepTabs/index.ts";
import type { BuilderStep } from "../../contracts/domain.ts";
import { canNext, canReveal } from "../../state/selectors.ts";
import type { BowlState } from "../../state/types.ts";
import styles from "./Build.module.css";

export type ActionBarProps = {
  state: BowlState;
  onStep: (step: BuilderStep) => void;
  onReveal: () => void;
};

export function ActionBar({ state, onStep, onReveal }: ActionBarProps) {
  const at = STEPS.indexOf(state.step);
  const next: BuilderStep | undefined = STEPS[at + 1];
  const ready = canReveal(state);
  const early = ready && next !== undefined;
  return (
    <>
      <span
        className={styles["counter"]}
        data-crowded={String(early)}
        data-testid="actionbar-count"
      >
        Step {at + 1} of {STEPS.length}
      </span>
      <span className={styles["actions"]}>
        {early && (
          <button
            type="button"
            className={styles["text"]}
            data-testid="actionbar-reveal"
            onClick={onReveal}
          >
            Reveal
          </button>
        )}
        <button
          type="button"
          className={`${styles["next"]} frame-pill`}
          data-testid="actionbar-next"
          disabled={next ? !canNext(state) : !ready}
          onClick={() => {
            if (next) onStep(next);
            else onReveal();
          }}
        >
          {next ? `Next: ${STEP_LABEL[next]}` : "Reveal my bowl"}
        </button>
      </span>
    </>
  );
}
