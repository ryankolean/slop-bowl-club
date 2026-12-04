// The builder's polite live region (spec, Screen readers). Announcements wait 400 ms after the last
// change and then describe everything since the previous announcement, so rapid taps collapse
// into one summary and taps that cancel out say nothing.
import { useEffect, useRef, useState } from "react";
import { liveSummary } from "../../state/selectors.ts";
import type { BowlState } from "../../state/types.ts";
import styles from "./Build.module.css";

export const LIVE_DEBOUNCE_MS = 400;

export function LiveRegion({ state }: { state: BowlState }) {
  // A fresh node per announcement, so the same words twice in a row are still read out.
  const [announced, setAnnounced] = useState({ text: "", n: 0 });
  // The state as last announced (or as first rendered): the "before" of the next summary.
  const said = useRef(state);

  useEffect(() => {
    if (state === said.current) return;
    // Each change restarts the wait, so the state this timer closes over is the latest one.
    const timer = setTimeout(() => {
      const summary = liveSummary(said.current, state);
      said.current = state;
      if (summary) {
        setAnnounced((a) => ({ text: summary, n: a.n + 1 }));
      }
    }, LIVE_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [state]);

  return (
    <div role="status" aria-live="polite" className={styles["sr"]} data-testid="build-live">
      <span key={announced.n}>{announced.text}</span>
    </div>
  );
}
