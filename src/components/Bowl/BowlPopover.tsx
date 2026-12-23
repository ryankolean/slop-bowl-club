// The W18 spot popover body: name and grams, macros, the portion control, Swap and Remove for a
// pick; name, style and components with Edit and Remove for a sauce line.
import type { Portion } from "../../contracts/domain.ts";
import { ingredientById } from "../../data/index.ts";
import { PortionControl } from "../PortionControl/index.ts";
import styles from "./Bowl.module.css";

export type PickPopoverProps = {
  id: string;
  name: string;
  portion: Portion;
  grams: number;
  filtered: boolean;
  onPortion: (portion: Portion) => void;
  onSwap: () => void;
  onRemove: () => void;
};

/** One pick's macros at its grams, rounded like the card: "380 kcal · P42 · C0 · F22". */
export function pickMacros(id: string, grams: number): string {
  const m = ingredientById(id)?.per100g;
  if (!m) return "";
  const at = (v: number) => Math.round((v * grams) / 100);
  return `${at(m.kcal)} kcal · P${at(m.protein)} · C${at(m.carbs)} · F${at(m.fat)}`;
}

export function PickPopover(p: PickPopoverProps) {
  return (
    <div className={styles["pop"]} data-testid={`bowl-popover-${p.id}`}>
      <div className={styles["popHead"]}>
        <h3 className={styles["popName"]}>{p.name}</h3>
        <span className={styles["popGrams"]} data-testid="bowl-popover-grams">
          {p.grams} g
        </span>
      </div>
      <p className={styles["popMacros"]} data-testid="bowl-popover-macros">
        {pickMacros(p.id, p.grams)}
      </p>
      {p.filtered && (
        <p className={styles["popWarn"]} data-testid="bowl-popover-filtered">
          Your filters skip this one.
        </p>
      )}
      <PortionControl label={`Portion for ${p.name}`} value={p.portion} onChange={p.onPortion} />
      <div className={styles["popActions"]}>
        <button
          type="button"
          className={`${styles["popButton"]} frame-pill`}
          data-testid="bowl-popover-swap"
          onClick={p.onSwap}
        >
          Swap
        </button>
        <button
          type="button"
          className={`${styles["popButton"] ?? ""} ${styles["popRemove"] ?? ""} frame-pill`}
          data-testid="bowl-popover-remove"
          onClick={p.onRemove}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

export type SaucePopoverProps = {
  index: number;
  name: string;
  style: "drizzle" | "dollop";
  components: string[];
  onEdit: () => void;
  onRemove: () => void;
};

export function SaucePopover(p: SaucePopoverProps) {
  return (
    <div className={styles["pop"]} data-testid={`bowl-popover-sauce-${p.index}`}>
      <div className={styles["popHead"]}>
        <h3 className={styles["popName"]}>{p.name}</h3>
        <span className={styles["popGrams"]}>{p.style === "dollop" ? "Dollop" : "Drizzle"}</span>
      </div>
      <p className={styles["popMacros"]}>{p.components.join(", ")}</p>
      <div className={styles["popActions"]}>
        <button
          type="button"
          className={`${styles["popButton"]} frame-pill`}
          data-testid="bowl-popover-edit"
          onClick={p.onEdit}
        >
          Edit
        </button>
        <button
          type="button"
          className={`${styles["popButton"] ?? ""} ${styles["popRemove"] ?? ""} frame-pill`}
          data-testid="bowl-popover-remove"
          onClick={p.onRemove}
        >
          Remove
        </button>
      </div>
    </div>
  );
}
