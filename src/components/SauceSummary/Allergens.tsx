// Compact allergen pills for a sauce (spec, Allergen tag contrast): a neutral pill with dark text,
// the allergen color only as a dot, so color is never the only signal. AllergenTags (T22) can
// replace this once the page composes both.
import type { Allergen } from "../../contracts/domain.ts";
import { ALLERGEN_LABEL } from "./facts.ts";
import styles from "./SauceSummary.module.css";

export function Allergens({ allergens }: { allergens: Allergen[] }) {
  if (allergens.length === 0) return null;
  return (
    <ul className={styles["allergens"]} aria-label="Allergens">
      {allergens.map((a) => (
        <li
          key={a}
          className={`${styles["allergen"]} frame-pill`}
          data-testid={`sauce-allergen-${a}`}
        >
          <span
            aria-hidden="true"
            className={styles["dot"]}
            style={{ background: `var(--c-allergen-${a})` }}
          />
          {ALLERGEN_LABEL[a]}
        </li>
      ))}
    </ul>
  );
}
