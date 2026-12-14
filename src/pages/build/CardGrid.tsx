// The cards for a Base, Protein or Veggies step (spec, Cards and portions; Desktop and keyboard).
// Items the filters exclude are hidden unless they are already in the bowl, where they stay with
// the conflict flag. The grid is one tab stop (roving tabindex): arrows move, Home and End jump.
import { useEffect, useState } from "react";
import { EmptyStep, NO_FILTERS, stepOptionCount } from "../../components/FilterBar/index.ts";
import { IngredientCard, cardGrams } from "../../components/IngredientCard/index.ts";
import type { Bowl, Filters, Step } from "../../contracts/domain.ts";
import { INGREDIENTS } from "../../data/index.ts";
import { itemAllowed } from "../../lib/filters.ts";
import { finishEntrances } from "../../motion/registry.ts";
import type { BowlAction, Rejection } from "../../state/types.ts";
import styles from "./Build.module.css";

export type CardGridProps = {
  step: Step;
  bowl: Bowl;
  filters: Filters;
  rejection: Rejection | null;
  dispatch: (a: BowlAction) => void;
  onFilters: (f: Filters) => void;
  /** The card whose wedge is hovered (T30b cross-highlight), or null. */
  highlight?: string | null;
  onHover?: (step: Step, id: string | null) => void;
};

const GRID = '[data-testid="grid"]';
const BODY = '[data-testid^="card-"][data-testid$="-body"]';
const BODY_ID = /^card-(.+)-body$/;

function columns(grid: Element): number {
  const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length;
  return Math.max(cols, 1);
}

function cardBody(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement) || !target.matches(BODY)) return null;
  return target.closest(GRID) ? target : null;
}

const MOVES: Record<string, (at: number, cols: number, last: number) => number> = {
  ArrowRight: (at) => at + 1,
  ArrowLeft: (at) => at - 1,
  ArrowDown: (at, cols) => at + cols,
  ArrowUp: (at, cols) => at - cols,
  Home: () => 0,
  End: (_, __, last) => last,
};

/**
 * The cards are the grid's own children (the layout counts its columns from them), so the
 * keyboard and focus handling listen on the document for events from a card in the grid.
 */
function useRovingCards(setActive: (id: string) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const body = cardBody(e.target);
      const move = MOVES[e.key];
      const grid = body?.closest(GRID);
      if (!body || !move || !grid) return;
      const bodies = Array.from(grid.querySelectorAll<HTMLElement>(BODY));
      const at = bodies.indexOf(body);
      const to = Math.min(
        Math.max(move(at, columns(grid), bodies.length - 1), 0),
        bodies.length - 1,
      );
      e.preventDefault();
      bodies[to]?.focus();
    };
    const onFocus = (e: FocusEvent) => {
      const id = BODY_ID.exec(cardBody(e.target)?.dataset["testid"] ?? "")?.[1];
      if (id) setActive(id);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [setActive]);
}

export function CardGrid({
  step,
  bowl,
  filters,
  rejection,
  dispatch,
  onFilters,
  highlight = null,
  onHover,
}: CardGridProps) {
  const [active, setActive] = useState<string | null>(null);
  useRovingCards(setActive);
  // Never slower to build (T60): a step change lands any running set-down first.
  useEffect(() => {
    finishEntrances();
  }, [step]);
  const picks = bowl[step];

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

  const cards = INGREDIENTS.filter(
    (i) =>
      i.step === step &&
      !i.retired &&
      (itemAllowed(i, filters) || picks.some((p) => p.id === i.id)),
  );
  const stop = cards.some((c) => c.id === active) ? active : (cards[0]?.id ?? null);
  const stepRejection =
    rejection?.target.kind === "step" && rejection.target.step === step ? rejection : null;

  return cards.map((i) => (
    <IngredientCard
      key={i.id}
      ingredient={i}
      pick={picks.find((p) => p.id === i.id) ?? null}
      grams={cardGrams(bowl, step, i.id)}
      filtered={!itemAllowed(i, filters)}
      rejection={stepRejection}
      tabIndex={i.id === stop ? 0 : -1}
      highlighted={i.id === highlight}
      {...(onHover
        ? {
            onHover: (id: string | null) => {
              onHover(step, id);
            },
          }
        : {})}
      onToggle={(id) => {
        dispatch({ type: "toggle", step, id });
      }}
      onPortion={(id, portion) => {
        dispatch({ type: "portion", step, id, portion });
      }}
    />
  ));
}
