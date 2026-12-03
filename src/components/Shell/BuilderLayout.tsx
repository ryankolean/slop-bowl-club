// The builder's zones (F01 to F03, T01; spec, Layout and Mobile layout): bowl, meter, step tabs,
// step row, the card grid as the only scroll container, and the thumb-zone action bar. It also
// keeps the builder's history rules, so the Build page gets both by composing it.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type UIEvent } from "react";
import type { Bowl, BuilderStep } from "../../contracts/domain.ts";
import { ingredientById } from "../../data/index.ts";
import { getPlatform } from "../../platform/index.ts";
import { useBowl } from "../../state/store.tsx";
import type { BowlAction, BowlState } from "../../state/types.ts";
import { STEP_PANEL_ID, StepTabs, stepTabId } from "../StepTabs/index.ts";
import styles from "./BuilderLayout.module.css";

export type BuilderLayoutProps = {
  /**
   * The bowl art (T24). It fills the bowl zone at every size. A function gets the zone state, so
   * the Bowl's C9 `zone` prop follows the collapse (T30a).
   */
  bowl: ReactNode | ((zone: BowlZoneState) => ReactNode);
  /** The protein meter (T26). */
  meter: ReactNode;
  /** The right end of the step row: legend "?" and the Filters button or chips (T22, T23). */
  stepTools?: ReactNode;
  /** The action bar content: step counter, Reveal and Next (T30). */
  actionBar: ReactNode;
  /** The cards for the current step; the grid lays them out in columns. */
  children: ReactNode;
  /**
   * Reveal mode (T30a): the content fills the whole builder and leaves the card grid and the
   * `tabpanel` role. The Reveal brings its own bowl and panes, so no other zone renders.
   */
  reveal?: boolean;
  /**
   * The desktop sauce station (T30a). Given, it replaces the tabs, step row, grid and action bar,
   * and the bowl and meter stay beside it.
   */
  pane?: ReactNode;
};

export type BowlZoneState = "open" | "picked" | "scrolled";

// F02: a threshold toggle, not scrubbed to the scroll, so it never jitters.
const COLLAPSE_AT = 24;

const RULE: Record<BuilderStep, string> = {
  base: "Pick 1 or 2 bases",
  protein: "Pick 1 or 2 proteins",
  veg: "Up to 4 veggies",
  sauce: "Add 1 or 2 sauces",
};

function hasPick(b: Bowl): boolean {
  return b.base.length + b.protein.length + b.veg.length + b.sauces.length > 0;
}

function summary(b: Bowl): string {
  const names = [...b.base, ...b.protein, ...b.veg].map((p) => ingredientById(p.id)?.name ?? p.id);
  if (b.sauces.length) names.push(b.sauces.length === 1 ? "1 sauce" : `${b.sauces.length} sauces`);
  return names.length ? names.join(" · ") : "Empty so far";
}

/**
 * Step changes replace the history entry; opening the Reveal pushes one, so Back returns to the
 * builder (spec, Navigation and history). A load that lands on the Reveal (a shared link) pushes
 * nothing, so Back from it leaves for the landing.
 */
function useBuilderHistory(state: BowlState, dispatch: (a: BowlAction) => void) {
  const prev = useRef(state);
  const entry = useRef(false);

  useEffect(() => {
    getPlatform().history.replaceStep(state.step);
  }, [state.step]);

  useEffect(() => {
    const p = prev.current;
    prev.current = state;
    const { history } = getPlatform();
    if (!p.revealed && state.revealed && p.bowl === state.bowl && !entry.current) {
      entry.current = true;
      history.push("reveal", () => {
        // Back removed the entry already; closing must not pop again.
        if (!entry.current) return;
        entry.current = false;
        dispatch({ type: "edit" });
      });
    } else if (p.revealed && !state.revealed && entry.current) {
      entry.current = false;
      history.pop();
    }
  }, [state, dispatch]);
}

export function BuilderLayout(p: BuilderLayoutProps) {
  const { state, dispatch } = useBowl();
  const grid = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // The step the grid was scrolled on; another step means a fresh, top-scrolled grid.
  const [scrolledOn, setScrolledOn] = useState<BuilderStep | null>(null);
  const scrolled = scrolledOn === state.step;
  const lastStep = useRef(state.step);

  useBuilderHistory(state, dispatch);

  // Changing step resets the grid to the top, which expands the bowl so the drop is visible (F02),
  // and moves focus to the step heading (spec, Focus management). Never on first render.
  useLayoutEffect(() => {
    if (lastStep.current === state.step) return;
    lastStep.current = state.step;
    if (grid.current) grid.current.scrollTop = 0;
    heading.current?.focus();
  }, [state.step]);

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    setScrolledOn(e.currentTarget.scrollTop > COLLAPSE_AT ? state.step : null);
  };

  const expand = () => {
    if (grid.current) grid.current.scrollTop = 0;
    setScrolledOn(null);
  };

  const zone: BowlZoneState = scrolled ? "scrolled" : hasPick(state.bowl) ? "picked" : "open";

  // The Reveal and the side pane unmount the grid, so its scrolled state cannot outlive it: the
  // grid comes back at the top, and no scroll event would clear it.
  if ((p.reveal || p.pane) && scrolledOn !== null) setScrolledOn(null);

  if (p.reveal) {
    return (
      <div className={styles["builder"]} data-testid="builder" data-mode="reveal">
        <div className={styles["content"]}>{p.children}</div>
      </div>
    );
  }

  return (
    <div className={styles["builder"]} data-testid="builder" data-mode="build">
      <section
        className={styles["bowl"]}
        data-testid="bowl"
        data-zone={zone}
        aria-label="Your bowl"
        // Collapsed, the wedges are too small to tap: a tap anywhere expands first (F02).
        onClick={zone === "scrolled" ? expand : undefined}
      >
        <div className={styles["art"]}>{typeof p.bowl === "function" ? p.bowl(zone) : p.bowl}</div>
        {zone === "scrolled" && (
          <button
            type="button"
            className={styles["summary"]}
            data-testid="bowl-summary"
            onClick={(e) => {
              e.stopPropagation();
              expand();
            }}
          >
            <span className={styles["summaryTitle"]}>Your bowl</span>
            <span className={styles["summaryText"]}>{summary(state.bowl)}</span>
          </button>
        )}
      </section>
      <div className={styles["meter"]} data-testid="meter">
        {p.meter}
      </div>
      {p.pane ? (
        <div className={styles["pane"]} data-testid="builder-pane">
          {p.pane}
        </div>
      ) : (
        <>
          <div className={styles["tabs"]}>
            <StepTabs
              step={state.step}
              bowl={state.bowl}
              onStep={(step) => {
                dispatch({ type: "step", step });
              }}
            />
          </div>
          <div className={styles["steprow"]} data-testid="steprow">
            <h2
              ref={heading}
              tabIndex={-1}
              className={styles["heading"]}
              data-testid="steprow-heading"
            >
              {RULE[state.step]}
            </h2>
            {p.stepTools && <div className={styles["tools"]}>{p.stepTools}</div>}
          </div>
          <div
            ref={grid}
            id={STEP_PANEL_ID}
            role="tabpanel"
            aria-labelledby={stepTabId(state.step)}
            className={styles["grid"]}
            data-testid="grid"
            onScroll={onScroll}
          >
            {p.children}
          </div>
          <div className={styles["actionbar"]} data-testid="actionbar">
            {p.actionBar}
          </div>
        </>
      )}
    </div>
  );
}
