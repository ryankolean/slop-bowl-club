// Hover cross-highlight (spec, Desktop and keyboard): hovering a selected card highlights its wedge
// and hovering a wedge highlights its card. Only on pointers that hover, so a tap on a phone never
// leaves a highlight behind; hover carries nothing touch users lack.
import { useCallback, useState } from "react";
import type { Bowl, BuilderStep, Step } from "../../contracts/domain.ts";

type Hover = { from: "card"; step: Step; id: string } | { from: "wedge"; key: string } | null;

export type CrossHighlight = {
  /** The Bowl's `highlight`: the `<step>:<id>` of the hovered selected card. */
  wedge: string | null;
  /** The id of the card on this step whose wedge is hovered. */
  card: string | null;
};

/** What to highlight for a hover, given the bowl and the step the grid shows. */
export function crossHighlight(hover: Hover, bowl: Bowl, step: BuilderStep): CrossHighlight {
  if (!hover) return { wedge: null, card: null };
  if (hover.from === "card") {
    // A card hover from another step is stale: a shortcut changed the step under a still pointer.
    const picked = hover.step === step && bowl[hover.step].some((p) => p.id === hover.id);
    return { wedge: picked ? `${hover.step}:${hover.id}` : null, card: null };
  }
  const at = hover.key.indexOf(":");
  const id = hover.key.slice(at + 1);
  if (step === "sauce" || hover.key.slice(0, at) !== step) return { wedge: null, card: null };
  return { wedge: null, card: bowl[step].some((p) => p.id === id) ? id : null };
}

function canHover(): boolean {
  if (typeof matchMedia !== "function") return true;
  return matchMedia("(hover: hover)").matches;
}

export function useCrossHighlight(bowl: Bowl, step: BuilderStep) {
  const [hover, setHover] = useState<Hover>(null);
  // A leave clears only its own side's hover: moving from a card onto a wedge fires the wedge's
  // pointerenter before the card's mouseleave, and that leave must not wipe the wedge hover.
  const onCardHover = useCallback((cardStep: Step, id: string | null) => {
    if (id === null) setHover((h) => (h?.from === "card" ? null : h));
    else if (canHover()) setHover({ from: "card", step: cardStep, id });
  }, []);
  const onWedgeHover = useCallback((key: string | null) => {
    if (key === null) setHover((h) => (h?.from === "wedge" ? null : h));
    else if (canHover()) setHover({ from: "wedge", key });
  }, []);
  return { ...crossHighlight(hover, bowl, step), onCardHover, onWedgeHover };
}
