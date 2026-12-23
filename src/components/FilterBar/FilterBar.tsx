// The builder's filter bar (spec, Diet and allergens; Mobile layout (375); W04, W05). Phones
// collapse the chips behind one "Filters" button with a count badge that opens the filters sheet;
// tablet and desktop show the chips inline. Filters are controlled: callers pass `useFilters()`.
import type { FilterBarProps } from "../../contracts/ui.ts";
import { activeFilterCount } from "./counts.ts";
import { FilterChips } from "./FilterChips.tsx";
import styles from "./FilterBar.module.css";

export function FilterBar({ filters, layout, onFilters, onOpen }: FilterBarProps) {
  if (layout === "chips") {
    return (
      <div className={styles["bar"]} data-testid="filterbar">
        <FilterChips filters={filters} onFilters={onFilters} testId="filterbar" layout="inline" />
      </div>
    );
  }

  const n = activeFilterCount(filters);
  return (
    <button
      type="button"
      className={styles["open"]}
      aria-haspopup="dialog"
      aria-label={n === 0 ? "Filters, none on" : `Filters, ${String(n)} on`}
      data-testid="filterbar-open"
      onClick={onOpen}
    >
      <span className={`${styles["pill"]} frame-pill`}>
        Filters
        <span className={styles["badge"]} data-active={n > 0} data-testid="filterbar-count">
          {n}
        </span>
      </span>
    </button>
  );
}
