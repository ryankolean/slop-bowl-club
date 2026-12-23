// The diet and "Free of" chips (W04 items 1 and 2), shared by the inline bar and the filters sheet.
// Each chip is a toggle button (`aria-pressed`) inside a labelled group, so a screen reader hears
// "Free of, Sesame, toggle button, pressed". Changing a filter never moves focus (spec, Focus
// management).
import { useId } from "react";
import { ALLERGENS } from "../../contracts/constants.ts";
import type { Allergen, Filters } from "../../contracts/domain.ts";
import { CheckBadge } from "../CheckBadge/index.ts";
import styles from "./FilterBar.module.css";

export const ALLERGEN_LABEL: Readonly<Record<Allergen, string>> = {
  peanut: "Peanut",
  treenut: "Tree nut",
  sesame: "Sesame",
  soy: "Soy",
  gluten: "Gluten",
  dairy: "Dairy",
  egg: "Egg",
  fish: "Fish",
  shellfish: "Shellfish",
};

const DIETS: readonly { diet: Filters["diet"]; label: string }[] = [
  { diet: "all", label: "All" },
  { diet: "vegetarian", label: "Vegetarian" },
  { diet: "vegan", label: "Vegan" },
];

export type FilterChipsProps = {
  filters: Filters;
  onFilters: (f: Filters) => void;
  /** Test id prefix: `<prefix>-diet-<diet>` and `<prefix>-free-<allergen>`. */
  testId: string;
  /** "stacked" in the sheet (W04); "inline" in the tablet and desktop bar, one wrapping row. */
  layout: "stacked" | "inline";
};

export function FilterChips({ filters, onFilters, testId, layout }: FilterChipsProps) {
  const id = useId();
  const toggle = (a: Allergen) => {
    const on = filters.freeOf.includes(a);
    // ALLERGENS order keeps the stored value stable however the chips were tapped.
    const freeOf = ALLERGENS.filter((x) => (x === a ? !on : filters.freeOf.includes(x)));
    onFilters({ ...filters, freeOf });
  };

  return (
    <div className={styles[layout]}>
      <div role="group" aria-labelledby={`${id}-diet`} className={styles["group"]}>
        <span id={`${id}-diet`} className={styles["heading"]}>
          Diet
        </span>
        <div className={styles["chips"]}>
          {DIETS.map(({ diet, label }) => (
            <button
              key={diet}
              type="button"
              className={`${styles["chip"]} frame-pill`}
              aria-pressed={filters.diet === diet}
              data-testid={`${testId}-diet-${diet}`}
              onClick={() => {
                if (filters.diet !== diet) onFilters({ ...filters, diet });
              }}
            >
              {label}
              {filters.diet === diet && <CheckBadge className={styles["check"]} />}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-labelledby={`${id}-free`} className={styles["group"]}>
        <span id={`${id}-free`} className={styles["heading"]}>
          Free of
        </span>
        <div className={styles["chips"]}>
          {ALLERGENS.map((a) => (
            <button
              key={a}
              type="button"
              className={`${styles["chip"]} frame-pill`}
              aria-pressed={filters.freeOf.includes(a)}
              data-testid={`${testId}-free-${a}`}
              onClick={() => {
                toggle(a);
              }}
            >
              <span
                className={styles["dot"]}
                style={{ background: `var(--c-allergen-${a})` }}
                aria-hidden="true"
              />
              {ALLERGEN_LABEL[a]}
              {filters.freeOf.includes(a) && <CheckBadge className={styles["check"]} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
