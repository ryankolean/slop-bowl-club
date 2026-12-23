// Allergen legend (spec: Diet and allergens; Mobile layout (375); W12). All nine tags plus "No
// major allergens", each with a one-line description. A bottom sheet on phones and tablets, a
// popover by its "?" button on desktop. Both come from the T21a primitives, so focus is trapped
// and returned, and Esc, the scrim and Back close it through onClose.
import { useRef, useSyncExternalStore, type Ref, type RefObject } from "react";
import { ALLERGENS } from "../../contracts/constants.ts";
import type { LegendProps } from "../../contracts/ui.ts";
import { BP } from "../../styles/tokens.ts";
import { ALLERGEN_INFO, AllergenTag, NO_ALLERGENS, type IconKind } from "../AllergenTags/index.ts";
import { Popover } from "../Popover/index.ts";
import { Sheet } from "../Sheet/index.ts";
import styles from "./Legend.module.css";

export const LEGEND_TITLE = "Allergen tags";

/** C9 props plus the "?" button the desktop popover points at. */
export type LegendComponentProps = LegendProps & { anchor?: RefObject<HTMLElement | null> };

export function legendLayout(width: number): LegendProps["layout"] {
  return width >= BP.desktop ? "popover" : "sheet";
}

const DESKTOP = `(min-width: ${String(BP.desktop)}px)`;

function subscribe(cb: () => void): () => void {
  if (typeof matchMedia !== "function") return () => undefined;
  const mq = matchMedia(DESKTOP);
  mq.addEventListener("change", cb);
  return () => {
    mq.removeEventListener("change", cb);
  };
}

/** Sheet below the desktop breakpoint, popover from it; follows window resizes. */
export function useLegendLayout(): LegendProps["layout"] {
  return useSyncExternalStore(
    subscribe,
    () => (typeof matchMedia === "function" && matchMedia(DESKTOP).matches ? "popover" : "sheet"),
    () => "sheet",
  );
}

const ROWS: readonly IconKind[] = [...ALLERGENS, "none"];

function LegendBody({
  highlight,
  onClose,
}: {
  highlight: LegendProps["highlight"] | undefined;
  onClose: () => void;
}) {
  return (
    <div className={styles["legend"]} data-testid="legend">
      <div className={styles["head"]}>
        <h2 className={styles["title"]}>{LEGEND_TITLE}</h2>
        <button
          type="button"
          className={styles["close"]}
          data-testid="legend-close"
          onClick={onClose}
        >
          Close
        </button>
      </div>
      <ul className={styles["list"]}>
        {ROWS.map((kind) => {
          const info = kind === "none" ? NO_ALLERGENS : ALLERGEN_INFO[kind];
          const lit = kind === highlight;
          return (
            <li
              key={kind}
              className={`${styles["row"]} frame-slot`}
              data-legend-row={kind}
              data-highlight={String(lit)}
              aria-current={lit || undefined}
            >
              <AllergenTag kind={kind} />
              <span className={styles["description"]} data-description>
                {info.description}
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles["note"]}>Approximate. Always check labels.</p>
    </div>
  );
}

export function Legend({ open, layout, highlight, onClose, anchor }: LegendComponentProps) {
  const none = useRef<HTMLElement>(null);
  const body = <LegendBody highlight={highlight} onClose={onClose} />;
  if (layout === "popover") {
    return (
      <Popover
        id="legend"
        label={LEGEND_TITLE}
        anchor={anchor ?? none}
        open={open}
        onClose={onClose}
      >
        {body}
      </Popover>
    );
  }
  return (
    <Sheet id="legend" label={LEGEND_TITLE} open={open} onClose={onClose}>
      {body}
    </Sheet>
  );
}

export type LegendButtonProps = { onOpen: () => void; ref?: Ref<HTMLButtonElement> };

/** The "?" at the end of a step row or beside a tag row (spec: Diet and allergens). */
export function LegendButton({ onOpen, ref }: LegendButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      className={styles["open"]}
      aria-label="What do these mean?"
      aria-haspopup="dialog"
      data-testid="legend-open"
      onClick={onOpen}
    >
      <span className="frame-circle" aria-hidden="true">
        ?
      </span>
    </button>
  );
}
