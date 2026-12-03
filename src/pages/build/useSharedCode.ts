// `/s/:code` (spec, Sharing; Codec): a valid code loads the bowl straight onto the Reveal, once per
// code, before the first paint. The load lands on the Reveal in the same step, so it pushes no
// history entry and Back from it leaves for the landing (T21). Anything else is a broken link.
import { useLayoutEffect, useMemo, useRef } from "react";
import { decode } from "../../lib/codec.ts";
import type { BowlAction } from "../../state/types.ts";

export type SharedLink = "none" | "valid" | "broken";

export function useSharedCode(
  code: string | undefined,
  dispatch: (a: BowlAction) => void,
): SharedLink {
  const result = useMemo(() => (code === undefined ? null : decode(code)), [code]);
  const loaded = useRef<string | null>(null);

  useLayoutEffect(() => {
    // Leaving the link forgets it, so coming back to the same code loads it again.
    if (code === undefined) loaded.current = null;
    if (!result?.ok || code === undefined || loaded.current === code) return;
    loaded.current = code;
    dispatch({ type: "load", bowl: result.bowl, source: "shared", reveal: true });
  }, [code, result, dispatch]);

  if (!result) return "none";
  return result.ok ? "valid" : "broken";
}
