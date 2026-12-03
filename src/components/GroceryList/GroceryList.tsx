// Grocery list on the Reveal (spec goal 16, W08 item 6, D02 item 4): Produce, Protein and Pantry for
// the chosen servings, with Copy to clipboard and a toast on success or denial.
import { useId, useMemo } from "react";
import type { GrocerySection } from "../../contracts/domain.ts";
import type { GroceryListProps } from "../../contracts/ui.ts";
import { groceryList, type GroceryLine } from "../../lib/grocery.ts";
import { servingsText } from "../ServingsStepper/index.ts";
import { toast } from "../Toast/index.ts";
import styles from "./GroceryList.module.css";

const SECTIONS: { id: GrocerySection; label: string }[] = [
  { id: "produce", label: "Produce" },
  { id: "protein", label: "Protein" },
  { id: "pantry", label: "Pantry" },
];

export function groceryText(name: string, servings: number, lines: GroceryLine[]): string {
  const out = [`${name}: grocery list, ${servingsText(servings)}`];
  for (const s of SECTIONS) {
    const inSection = lines.filter((l) => l.section === s.id);
    if (inSection.length === 0) continue;
    out.push("", s.label, ...inSection.map((l) => `- ${l.name}: ${l.qty}`));
  }
  return out.join("\n");
}

// The C10 adapters cover share and download but not plain-text copy, so the Clipboard API is
// used directly; a missing API counts as a denial.
async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !("clipboard" in navigator)) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function GroceryList({ bowl, derived, servings }: GroceryListProps) {
  const lines = useMemo(() => groceryList(bowl, servings), [bowl, servings]);
  const titleId = useId();

  const onCopy = () => {
    void copyText(groceryText(derived.name, servings, lines)).then((ok) => {
      toast({ text: ok ? "Grocery list copied" : "Couldn't copy the list. Try again?" });
    });
  };

  return (
    <section className={styles["list"]} aria-labelledby={titleId} data-testid="grocery">
      <div className={styles["head"]}>
        <h2 id={titleId} className={styles["title"]} data-testid="grocery-title">
          Grocery list · {servingsText(servings)}
        </h2>
        <button
          type="button"
          className={styles["copy"]}
          data-testid="grocery-copy"
          onClick={onCopy}
        >
          Copy
        </button>
      </div>
      <div className={styles["sections"]}>
        {SECTIONS.map((s) => {
          const inSection = lines.filter((l) => l.section === s.id);
          if (inSection.length === 0) return null;
          return (
            <div key={s.id} className={styles["section"]} data-testid={`grocery-section-${s.id}`}>
              <h3 className={styles["label"]}>{s.label}</h3>
              <ul className={styles["lines"]}>
                {inSection.map((l) => (
                  <li key={l.id} className={styles["line"]} data-testid={`grocery-line-${l.id}`}>
                    <span>{l.name}</span>
                    <span className={styles["qty"]}>{l.qty}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
