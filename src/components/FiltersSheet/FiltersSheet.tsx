// The filters bottom sheet (W04; spec, Diet and allergens). Diet and "Free of" chips, Clear all, the
// legend link, warnings for bowl items the filters now exclude, and "Show n" with the live count for
// the current step, which closes the sheet. Controlled like the other overlays: T30 passes
// `open={overlay === "filters"}` and `onClose={() => setOverlay(null)}` from useOverlay, so Back,
// Esc, the scrim and a swipe all close it through history (T21a).
import { useRef } from "react";
import type { Bowl, BuilderStep, Filters } from "../../contracts/domain.ts";
import {
  FilterChips,
  NO_FILTERS,
  activeFilterCount,
  showLabel,
  stepOptionCount,
} from "../FilterBar/index.ts";
import { Sheet } from "../Sheet/index.ts";
import { FilterConflicts } from "./FilterConflicts.tsx";
import styles from "./FiltersSheet.module.css";

export type FiltersSheetProps = {
  open: boolean;
  bowl: Bowl;
  /** The builder step the "Show n" count is for. */
  step: BuilderStep;
  filters: Filters;
  onFilters: (f: Filters) => void;
  /** Drops a filtered item from the bowl; T30 passes `useRemoveFiltered()`. */
  onRemove: (id: string) => void;
  /** "What do these mean?": opens the allergen legend (W12). */
  onLegend: () => void;
  onClose: () => void;
};

export function FiltersSheet(p: FiltersSheetProps) {
  const show = useRef<HTMLButtonElement>(null);
  const n = stepOptionCount(p.step, p.filters);

  return (
    <Sheet id="filters" label="Filters" open={p.open} onClose={p.onClose}>
      <div className={styles["sheet"]}>
        {/* The options scroll on their own and "Show n" sits below them, so it stays in reach
            when the chips and warnings run past a short phone screen. */}
        <div className={styles["scroll"]}>
          <div className={styles["header"]}>
            <h2 className={styles["title"]}>Filters</h2>
            <button
              type="button"
              className={styles["link"]}
              disabled={activeFilterCount(p.filters) === 0}
              data-testid="filters-clear"
              onClick={() => {
                p.onFilters(NO_FILTERS);
              }}
            >
              Clear all
            </button>
          </div>
          <FilterChips
            filters={p.filters}
            onFilters={p.onFilters}
            testId="filters"
            layout="stacked"
          />
          <button
            type="button"
            className={styles["link"]}
            data-testid="filters-legend"
            onClick={p.onLegend}
          >
            What do these mean?
          </button>
          <FilterConflicts
            bowl={p.bowl}
            filters={p.filters}
            testId="filters-conflict"
            onRemove={(id) => {
              p.onRemove(id);
              // The pressed button is gone with its warning; keep focus inside the dialog.
              show.current?.focus();
            }}
          />
        </div>
        <button
          ref={show}
          type="button"
          className={`${styles["show"]} frame-pill`}
          data-testid="filters-show"
          onClick={p.onClose}
        >
          {showLabel(p.step, n)}
        </button>
      </div>
    </Sheet>
  );
}
