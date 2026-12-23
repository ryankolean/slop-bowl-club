// The Sauce step's own panel (spec, Builder steps; W17): a launch pad, not the station. Before a
// sauce: "Open sauce station" and quick-pick presets that add a sauce as-is. After: one summary
// card per sauce plus "Add a second sauce", hidden at two. The page moves focus to
// `sauce-pad-add-second` (or Next) after Add to bowl, per Focus management.
import { SELECTION } from "../../contracts/constants.ts";
import type { Sauce, SaucePreset } from "../../contracts/domain.ts";
import { SauceChip } from "../SauceChip/index.ts";
import { MiniCup, SauceSummary } from "../SauceSummary/index.ts";
import styles from "./SaucePad.module.css";

export type SaucePadProps = {
  sauces: Sauce[];
  /** Already filtered, like the station's presets. */
  presets: SaucePreset[];
  /** Opens the station: null for a new sauce, or the index to edit. */
  onOpen: (index: number | null) => void;
  onQuickPick: (presetId: string) => void;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
};

export function SaucePad({
  sauces,
  presets,
  onOpen,
  onQuickPick,
  onEdit,
  onRemove,
}: SaucePadProps) {
  if (sauces.length === 0) {
    return (
      <section className={styles["pad"]} aria-labelledby="sauce-pad-title" data-testid="sauce-pad">
        <h2 id="sauce-pad-title" className={styles["title"]}>
          Mix a sauce
        </h2>
        <p className={styles["sub"]}>Pick a preset or build one from scratch. 1 or 2 sauces.</p>
        <div className={`${styles["launch"]} frame-card`}>
          <MiniCup color={null} />
          <button
            type="button"
            className={`${styles["open"]} frame-pill`}
            data-testid="sauce-pad-open"
            onClick={() => {
              onOpen(null);
            }}
          >
            Open sauce station
          </button>
        </div>
        {presets.length > 0 && (
          <>
            <h3 id="sauce-pad-quick" className={styles["label"]}>
              Quick picks (adds as-is)
            </h3>
            <div className={styles["scroller"]} role="group" aria-labelledby="sauce-pad-quick">
              {presets.map((p) => (
                <SauceChip
                  key={p.id}
                  label={p.name}
                  pressed={false}
                  testId={`sauce-pad-quick-${p.id}`}
                  onPress={() => {
                    onQuickPick(p.id);
                  }}
                />
              ))}
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <section className={styles["pad"]} aria-label="Your sauces" data-testid="sauce-pad">
      {sauces.map((sauce, i) => (
        <SauceSummary key={i} sauce={sauce} index={i} onEdit={onEdit} onRemove={onRemove} />
      ))}
      {sauces.length < SELECTION.sauce.max && (
        <button
          type="button"
          className={`${styles["second"]} frame-card`}
          data-testid="sauce-pad-add-second"
          onClick={() => {
            onOpen(null);
          }}
        >
          + Add a second sauce
        </button>
      )}
    </section>
  );
}
