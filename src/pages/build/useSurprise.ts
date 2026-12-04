// Surprise me on the Reveal (spec, Goals 7; Navigation and history): a new bowl that respects the
// filters (C4 `surpriseBowl`), shown with the replay, and an Undo toast instead of a confirm. The
// store's `load` with source "surprise" on a Reveal records the undo entry (C5).
import { useCallback, useState } from "react";
import { toast } from "../../components/Toast/index.ts";
import type { Filters } from "../../contracts/domain.ts";
import { surpriseBowl } from "../../lib/surprise.ts";
import type { BowlAction } from "../../state/types.ts";

export type Surprise = {
  surprise: () => void;
  /** Changes with every surprise, so the Reveal remounts and plays the replay again. */
  revealKey: number;
  /** True from a surprise until its replay has started. */
  replay: boolean;
  onReplayed: () => void;
};

export function useSurprise(
  dispatch: (a: BowlAction) => void,
  filters: Filters,
  rand: () => number = Math.random,
): Surprise {
  const [revealKey, setRevealKey] = useState(0);
  const [replay, setReplay] = useState(false);

  const surprise = useCallback(() => {
    const { bowl } = surpriseBowl(filters, rand);
    dispatch({ type: "load", bowl, source: "surprise", reveal: true });
    setRevealKey((k) => k + 1);
    setReplay(true);
    toast({
      text: "New surprise bowl",
      hold: "long",
      undo: () => {
        dispatch({ type: "undo" });
      },
    });
  }, [dispatch, filters, rand]);

  const onReplayed = useCallback(() => {
    setReplay(false);
  }, []);

  return { surprise, revealKey, replay, onReplayed };
}
