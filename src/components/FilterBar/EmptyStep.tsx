// The grid's empty state when the filters leave a step with nothing (spec, Diet and allergens;
// W04 item 5). T30 renders it in place of the cards when `stepOptionCount(step, filters)` is 0.
import styles from "./FilterBar.module.css";

export type EmptyStepProps = {
  /** Resets the filters; callers pass `setFilters(NO_FILTERS)`. */
  onClear: () => void;
};

export function EmptyStep({ onClear }: EmptyStepProps) {
  return (
    <div className={styles["empty"]} data-testid="filters-empty">
      <p className={styles["emptyTitle"]}>Nothing fits your filters</p>
      <p className={styles["emptyText"]}>Loosen one up and the options come back.</p>
      <button
        type="button"
        className={`${styles["clear"]} frame-pill`}
        data-testid="filters-empty-clear"
        onClick={onClear}
      >
        Clear filters
      </button>
    </div>
  );
}
