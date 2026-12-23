// One sauce on the Sauce step panel (W17 item 5 and 6): name, style, components, allergen tags and
// kcal, with Edit (reopens the station with this sauce) and Remove (the page shows the Undo toast).
import type { Sauce } from "../../contracts/domain.ts";
import { mixColor, sauceStyle } from "../../lib/colormix.ts";
import { sauceName } from "../../lib/matcher.ts";
import { Allergens } from "./Allergens.tsx";
import { componentNames, sauceFacts } from "./facts.ts";
import { MiniCup } from "./MiniCup.tsx";
import styles from "./SauceSummary.module.css";

export type SauceSummaryProps = {
  sauce: Sauce;
  index: number;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
};

export function SauceSummary({ sauce, index, onEdit, onRemove }: SauceSummaryProps) {
  const name = sauceName(sauce);
  const facts = sauceFacts(sauce);
  const headingId = `sauce-summary-name-${String(index)}`;
  return (
    <div className={`${styles["wrap"]} frame-slot`}>
      <article
        className={`${styles["card"]} frame-card`}
        aria-labelledby={headingId}
        data-testid={`sauce-summary-${String(index)}`}
      >
        <MiniCup color={mixColor(sauce)} />
        <div className={styles["text"]}>
          <h3 className={styles["name"]} id={headingId}>
            {name} <span className={styles["style"]}>{sauceStyle(sauce)}</span>
          </h3>
          <p className={styles["parts"]}>{componentNames(sauce).join(" · ")}</p>
          <div className={styles["facts"]}>
            <Allergens allergens={facts.allergens} />
            <span>{facts.kcal} kcal</span>
          </div>
        </div>
        <div className={styles["actions"]}>
          <button
            type="button"
            className={`${styles["edit"]} frame-pill`}
            aria-label={`Edit ${name}`}
            data-testid={`sauce-summary-edit-${String(index)}`}
            onClick={() => {
              onEdit(index);
            }}
          >
            Edit
          </button>
          <button
            type="button"
            className={styles["remove"]}
            aria-label={`Remove ${name}`}
            data-testid={`sauce-summary-remove-${String(index)}`}
            onClick={() => {
              onRemove(index);
            }}
          >
            Remove
          </button>
        </div>
      </article>
    </div>
  );
}
