// Macro panel on the Reveal (spec goal 13, W08 item 4): always one bowl, labeled approximate, with
// a calorie split bar for protein, carbs and fat. The bar is decorative; the numbers are the text.
import { useId } from "react";
import type { MacroPanelProps } from "../../contracts/ui.ts";
import { roundMacros } from "../../lib/macros.ts";
import styles from "./MacroPanel.module.css";

// Atwater factors: kcal per gram.
const SPLIT = [
  { key: "protein", kcal: 4 },
  { key: "carbs", kcal: 4 },
  { key: "fat", kcal: 9 },
] as const;

const number = new Intl.NumberFormat("en-US");

export function MacroPanel({ macros, servings }: MacroPanelProps) {
  const r = roundMacros(macros);
  const headingId = useId();
  return (
    <section
      className={`${styles["panel"]} frame-card`}
      aria-labelledby={headingId}
      data-testid="macros"
    >
      <h2 id={headingId} className={styles["heading"]} data-testid="macros-heading">
        Macros <span className={styles["note"]}>(1 bowl, approximate)</span>
      </h2>
      <div className={`${styles["bar"]} frame-track`} aria-hidden="true" data-testid="macros-bar">
        {SPLIT.map(({ key, kcal }) => (
          <span
            key={key}
            className={styles["seg"]}
            data-part={key}
            data-testid={`macros-bar-${key}`}
            style={{ flexGrow: r[key] * kcal }}
          />
        ))}
      </div>
      <ul className={styles["values"]}>
        <li data-testid="macros-kcal">{number.format(r.kcal)} kcal</li>
        <li data-testid="macros-protein">{r.protein} g protein</li>
        <li data-testid="macros-carbs">{r.carbs} g carbs</li>
        <li data-testid="macros-fat">{r.fat} g fat</li>
        <li data-testid="macros-fiber">{r.fiber} g fiber</li>
      </ul>
      {servings > 1 && (
        <p className={styles["total"]} data-testid="macros-servings">
          {servings} servings = {number.format(Math.round(r.kcal * servings))} kcal
        </p>
      )}
    </section>
  );
}
