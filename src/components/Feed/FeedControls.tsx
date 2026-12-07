// The feed's controls (W15 items 1 and 2): sorts, the Top window, the Filters button and the
// protein family chips. Every control is a toggle button (`aria-pressed`) in a labelled group, so a
// screen reader hears "Sort, Most protein, toggle button, pressed". Changing one never moves focus.
import type { FeedQuery } from "../../contracts/api.ts";
import type { ProteinFamily } from "../../contracts/domain.ts";
import { FAMILIES, SORTS, WINDOWS } from "./labels.ts";
import styles from "./Feed.module.css";

export type FeedView = {
  sort: FeedQuery["sort"];
  window: FeedQuery["window"];
  family: ProteinFamily | undefined;
};

export function FeedControls(p: {
  view: FeedView;
  filterCount: number;
  onView: (v: FeedView) => void;
  onFilters: () => void;
}) {
  const { view } = p;
  return (
    <div className={styles["controls"]}>
      <div role="group" aria-label="Sort" className={styles["sorts"]}>
        {SORTS.map(({ sort, label }) => (
          <button
            key={sort}
            type="button"
            className={styles["sort"]}
            aria-pressed={view.sort === sort}
            data-testid={`feed-sort-${sort}`}
            onClick={() => {
              if (view.sort !== sort) p.onView({ ...view, sort });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={styles["row"]}>
        {view.sort === "top" && (
          <div role="group" aria-label="Time window" className={styles["chips"]}>
            {WINDOWS.map(({ window, label }) => (
              <button
                key={window}
                type="button"
                className={styles["chip"]}
                aria-pressed={view.window === window}
                data-testid={`feed-window-${window}`}
                onClick={() => {
                  if (view.window !== window) p.onView({ ...view, window });
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className={styles["chip"]}
          aria-haspopup="dialog"
          data-testid="feed-filters-open"
          data-active={String(p.filterCount > 0)}
          onClick={p.onFilters}
        >
          {p.filterCount > 0 ? `Filters · ${String(p.filterCount)}` : "Filters"}
        </button>
      </div>
      <div role="group" aria-label="Protein" className={styles["families"]}>
        {FAMILIES.map(({ family, label }) => (
          <button
            key={family}
            type="button"
            className={styles["chip"]}
            aria-pressed={view.family === family}
            data-testid={`feed-family-${family}`}
            onClick={() => {
              p.onView({ ...view, family: view.family === family ? undefined : family });
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
