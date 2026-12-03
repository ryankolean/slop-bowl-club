// True from a C8 breakpoint up; follows window resizes. Without matchMedia (tests, old engines) it
// answers the phone layout, which works at every size.
import { useCallback, useSyncExternalStore } from "react";

export function useMinWidth(px: number): boolean {
  const query = `(min-width: ${String(px)}px)`;
  const subscribe = useCallback(
    (cb: () => void) => {
      if (typeof matchMedia !== "function") return () => undefined;
      const mq = matchMedia(query);
      mq.addEventListener("change", cb);
      return () => {
        mq.removeEventListener("change", cb);
      };
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => typeof matchMedia === "function" && matchMedia(query).matches,
    () => false,
  );
}
