// Warnings for bowl items the active filters exclude, each with a one-tap remove (spec, Diet and
// allergens; W04 item 4). Shown in the filters sheet and on the step and Reveal allergen rows; the
// wedge badge is the bowl's (T24). Renders nothing when there is no conflict.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useRef, useState } from "react";
import type { Allergen, Bowl, Filters } from "../../contracts/domain.ts";
import { filterConflicts } from "../../lib/filters.ts";
import { FADE_SECONDS, reducedMotion } from "../Scrim/index.ts";
import { conflictText, itemName } from "./conflicts.ts";
import styles from "./FiltersSheet.module.css";

export type FilterConflictsProps = {
  bowl: Bowl;
  filters: Filters;
  onRemove: (id: string) => void;
  /** Test id prefix: `<prefix>-<id>` per warning and `<prefix>-remove-<id>`. */
  testId?: string;
};

/** How far a new warning drops in from, in px of `y` (transform only). */
const ENTER_Y = -8;

function Conflict(p: {
  id: string;
  reasons: Allergen[] | ["diet"];
  filters: Filters;
  onRemove: (id: string) => void;
  testId: string;
  animate: boolean;
}) {
  const row = useRef<HTMLLIElement>(null);

  // A warning a filter change just caused eases in so it is noticed; a reduced-motion fade
  // otherwise (spec, Reduced motion). Warnings already there when the row mounts (the sheet opening,
  // a fixture) just show.
  useGSAP(
    () => {
      if (!p.animate) return;
      if (reducedMotion()) {
        gsap.from(row.current, { opacity: 0, duration: FADE_SECONDS });
        return;
      }
      gsap.from(row.current, {
        opacity: 0,
        y: ENTER_Y,
        duration: FADE_SECONDS * 2,
        ease: "power2.out",
      });
    },
    { scope: row },
  );

  return (
    <li
      ref={row}
      className={`${styles["conflict"]} frame-card`}
      data-testid={`${p.testId}-${p.id}`}
    >
      <span>{conflictText(p.id, p.reasons, p.filters)}.</span>
      <button
        type="button"
        className={styles["remove"]}
        aria-label={`Remove ${itemName(p.id).toLowerCase()}`}
        data-testid={`${p.testId}-remove-${p.id}`}
        onClick={() => {
          p.onRemove(p.id);
        }}
      >
        Remove it
      </button>
    </li>
  );
}

export function FilterConflicts({
  bowl,
  filters,
  onRemove,
  testId = "conflict",
}: FilterConflictsProps) {
  const conflicts = filterConflicts(bowl, filters);
  // Warnings present at mount are not news, so only later ones animate.
  const [initial] = useState(() => new Set(conflicts.map((c) => c.id)));
  if (conflicts.length === 0) return null;
  return (
    <ul className={styles["conflicts"]} aria-label="Filter warnings" data-testid={`${testId}s`}>
      {conflicts.map((c) => (
        <Conflict
          key={c.id}
          id={c.id}
          reasons={c.reasons}
          filters={filters}
          onRemove={onRemove}
          testId={testId}
          animate={!initial.has(c.id)}
        />
      ))}
    </ul>
  );
}
