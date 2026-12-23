// Allergen tags (spec: Diet and allergens; Allergen tag contrast; W12, W19). A neutral pill with
// dark text and the icon; the allergen color is only the left border, so contrast holds on any
// background. Compact tags (cards) show the icon with the label as accessible name. Standalone
// rows pass onOpenLegend and each tag becomes a button that opens the legend at itself; tags
// without it are not separate tap targets.
import { ALLERGENS } from "../../contracts/constants.ts";
import type { Allergen } from "../../contracts/domain.ts";
import type { AllergenTagsProps } from "../../contracts/ui.ts";
import { AllergenIcon, type IconKind } from "./AllergenIcon.tsx";
import { ALLERGEN_INFO, NO_ALLERGENS } from "./allergens.ts";
import styles from "./AllergenTags.module.css";

export type AllergenTagProps = {
  kind: IconKind;
  compact?: boolean;
  onOpen?: () => void;
};

export function AllergenTag({ kind, compact = false, onOpen }: AllergenTagProps) {
  const label = kind === "none" ? NO_ALLERGENS.label : ALLERGEN_INFO[kind].label;
  const inner = (
    <>
      <AllergenIcon kind={kind} />
      <span className={compact ? styles["sr"] : styles["label"]} data-sr={compact || undefined}>
        {label}
      </span>
    </>
  );
  const common = {
    // An icon alone is nearly square, where a pill's ends would pucker.
    className: `${styles["tag"]} ${compact ? "frame-circle" : "frame-pill"}`,
    "data-allergen": kind,
    "data-compact": String(compact),
    "data-testid": `tag-${kind}`,
  };
  if (onOpen) {
    return (
      <button type="button" {...common} aria-haspopup="dialog" onClick={onOpen}>
        {inner}
      </button>
    );
  }
  return <span {...common}>{inner}</span>;
}

export function AllergenTags({ allergens, compact = false, onOpenLegend }: AllergenTagsProps) {
  const present = new Set<Allergen>(allergens);
  const ordered = ALLERGENS.filter((a) => present.has(a));
  return (
    <ul className={styles["row"]} data-compact={String(compact)} aria-label="Allergens">
      {ordered.length === 0 ? (
        <li className="frame-slot">
          <AllergenTag kind="none" compact={compact} />
        </li>
      ) : (
        ordered.map((a) => (
          <li key={a} className="frame-slot">
            <AllergenTag
              kind={a}
              compact={compact}
              {...(onOpenLegend
                ? {
                    onOpen: () => {
                      onOpenLegend(a);
                    },
                  }
                : {})}
            />
          </li>
        ))
      )}
    </ul>
  );
}
