// Limit feedback (spec item 15): a rejected pick gets a short toast. The bowl wobble and wedge
// flash for the same rejection belong to the Bowl.
import { useEffect } from "react";
import type { Rejection } from "../../state/types.ts";
import { toast } from "./store.ts";

export function rejectionText(r: Rejection): string {
  return r.reason === "full"
    ? "Bowl's full, chef."
    : "That one's filtered out. Change filters to add it.";
}

/** Toasts once per rejection; `at` tells a new rejection from a re-render of the same one. */
export function useLimitToast(rejection: Rejection | null): void {
  const at = rejection?.at;
  const text = rejection ? rejectionText(rejection) : null;
  useEffect(() => {
    if (at !== undefined && text) toast({ text });
  }, [at, text]);
}
