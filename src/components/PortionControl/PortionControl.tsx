// Light / Regular / Extra (spec: Cards and portions; W03, W19). A radio group: the checked segment
// is the only tab stop, arrow keys move the choice (wrapping), Home and End jump to the ends. A
// tap sets the portion; it never deselects the card.
import { useRef, type KeyboardEvent } from "react";
import type { Portion } from "../../contracts/domain.ts";
import styles from "./PortionControl.module.css";

export const PORTIONS: readonly Portion[] = ["light", "regular", "extra"];

const NAME: Readonly<Record<Portion, string>> = {
  light: "Light",
  regular: "Regular",
  extra: "Extra",
};
// "Regular" does not fit three segments on a 375 card; the accessible name keeps the full word.
const SHORT: Readonly<Record<Portion, string>> = { light: "Light", regular: "Reg", extra: "Extra" };

export const PORTION_NAME = NAME;

export type PortionControlProps = {
  /** The group's accessible name, for example "Portion for Tofu". */
  label: string;
  value: Portion;
  onChange: (portion: Portion) => void;
};

const STEP: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

export function PortionControl({ label, value, onChange }: PortionControlProps) {
  const radios = useRef<Partial<Record<Portion, HTMLButtonElement | null>>>({});

  const choose = (p: Portion): void => {
    radios.current[p]?.focus();
    if (p !== value) onChange(p);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const at = PORTIONS.indexOf(value);
    let next: Portion | undefined;
    const step = STEP[e.key];
    if (step !== undefined) next = PORTIONS[(at + step + PORTIONS.length) % PORTIONS.length];
    else if (e.key === "Home") next = PORTIONS[0];
    else if (e.key === "End") next = PORTIONS.at(-1);
    if (next === undefined) return;
    e.preventDefault();
    choose(next);
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`${styles["group"]} frame-pill`}
      onKeyDown={onKeyDown}
    >
      {PORTIONS.map((p) => {
        const checked = p === value;
        return (
          <button
            key={p}
            ref={(el) => {
              radios.current[p] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={NAME[p]}
            tabIndex={checked ? 0 : -1}
            className={styles["segment"]}
            data-testid={`card-portion-${p}`}
            onClick={() => {
              choose(p);
            }}
          >
            {SHORT[p]}
          </button>
        );
      })}
    </div>
  );
}
