// The cards for a Base, Protein or Veggies step (spec, Cards and portions; Desktop and keyboard).
// Items the filters exclude are hidden unless they are already in the bowl, where they stay with
// the conflict flag. The grid is one tab stop (roving tabindex): arrows move, Home and End jump.
import { useState, type KeyboardEvent } from "react";
import { EmptyStep, NO_FILTERS, stepOptionCount } from "../../components/FilterBar/index.ts";
import { IngredientCard, cardGrams } from "../../components/IngredientCard/index.ts";
import type { Bowl, Filters, Step } from "../../contracts/domain.ts";
import { INGREDIENTS } from "../../data/index.ts";
import { itemAllowed } from "../../lib/filters.ts";
import type { BowlAction, Rejection } from "../../state/types.ts";
import styles from "./Build.module.css";

export type CardGridProps = {
  step: Step;
  bowl: Bowl;
  filters: Filters;
  rejection: Rejection | null;
  dispatch: (a: BowlAction) => void;
  onFilters: (f: Filters) => void;
};

const BODY = '[data-testid$="-body"]';

function columns(grid: Element | null): number {
  if (!grid) return 1;
  const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length;
  return Math.max(cols, 1);
}

export function CardGrid({ step, bowl, filters, rejection, dispatch, onFilters }: CardGridProps) {
  const [active, setActive] = useState<string | null>(null);
  const picks = bowl[step];
  const cards = INGREDIENTS.filter(
    (i) =>
      i.step === step &&
      !i.retired &&
      (itemAllowed(i, filters) || picks.some((p) => p.id === i.id)),
  );

  if (stepOptionCount(step, filters) === 0 && picks.length === 0) {
    return (
      <div className={styles["span"]}>
        <EmptyStep
          onClear={() => {
            onFilters(NO_FILTERS);
          }}
        />
      </div>
    );
  }

  const stop = cards.some((c) => c.id === active) ? active : (cards[0]?.id ?? null);
  const stepRejection =
    rejection?.target.kind === "step" && rejection.target.step === step ? rejection : null;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const bodies = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(BODY));
    const at = bodies.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    const cols = columns(e.currentTarget.parentElement);
    const to: Record<string, number> = {
      ArrowRight: at + 1,
      ArrowLeft: at - 1,
      ArrowDown: at + cols,
      ArrowUp: at - cols,
      Home: 0,
      End: bodies.length - 1,
    };
    const target = to[e.key];
    if (target === undefined) return;
    e.preventDefault();
    const el = bodies[Math.min(Math.max(target, 0), bodies.length - 1)];
    el?.focus();
  };

  return (
    <div className={styles["cards"]} onKeyDown={onKeyDown}>
      {cards.map((i) => (
        <div
          key={i.id}
          className={styles["cell"]}
          onFocus={() => {
            setActive(i.id);
          }}
        >
          <IngredientCard
            ingredient={i}
            pick={picks.find((p) => p.id === i.id) ?? null}
            grams={cardGrams(bowl, step, i.id)}
            filtered={!itemAllowed(i, filters)}
            rejection={stepRejection}
            tabIndex={i.id === stop ? 0 : -1}
            onToggle={(id) => {
              dispatch({ type: "toggle", step, id });
            }}
            onPortion={(id, portion) => {
              dispatch({ type: "portion", step, id, portion });
            }}
          />
        </div>
      ))}
    </div>
  );
}
