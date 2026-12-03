// The one-tap remove for a filtered item, wired to the bowl store: drop it and offer Undo for 5 s
// (spec, Navigation and history: Remove shows an "Undo" toast instead of a confirm dialog).
import { useCallback } from "react";
import { useBowl } from "../../state/store.tsx";
import { toast } from "../Toast/index.ts";
import { itemName, removeAction } from "./conflicts.ts";

export function useRemoveFiltered(): (id: string) => void {
  const { state, dispatch } = useBowl();
  const { bowl } = state;
  return useCallback(
    (id: string) => {
      const action = removeAction(bowl, id);
      if (!action) return;
      dispatch(action);
      toast({
        text: `Removed ${itemName(id).toLowerCase()}`,
        hold: "long",
        undo: () => {
          dispatch({ type: "undo" });
        },
      });
    },
    [bowl, dispatch],
  );
}
