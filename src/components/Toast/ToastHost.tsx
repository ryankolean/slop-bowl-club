// Mounted once by the builder page (T30). The polite live region stays in the DOM even when empty,
// so screen readers announce the first toast too. Toasts never take focus.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MOTION } from "../../styles/tokens.ts";
import { prefersReducedMotion } from "./reducedMotion.ts";
import { currentToast, dismissToast, subscribeToast, type ToastEntry } from "./store.ts";
import styles from "./Toast.module.css";

gsap.registerPlugin(useGSAP);

const SLIDE_S = MOTION.toast.in / 1000;
const FADE_S = MOTION.reducedFade / 1000;
// Below its own box plus the 12 px gap above the action bar, so it slides in from off the bar.
const OFFSET_PCT = 150;

function holdMs(entry: ToastEntry): number {
  if (entry.hold) return MOTION.toast.hold[entry.hold];
  return entry.undo ? MOTION.toast.hold.long : MOTION.toast.hold.short;
}

function ToastItem({ entry }: { entry: ToastEntry }) {
  const scope = useRef<HTMLDivElement>(null);
  const reduced = useRef(prefersReducedMotion());
  const [leaving, setLeaving] = useState(false);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const remaining = useRef(holdMs(entry));
  const startedAt = useRef(0);
  const hovered = useRef(false);
  const focused = useRef(false);

  const leave = useCallback(() => {
    setLeaving(true);
    const outMs = reduced.current ? MOTION.reducedFade : MOTION.toast.in;
    timer.current = setTimeout(() => {
      dismissToast(entry.id);
    }, outMs);
  }, [entry.id]);

  const run = useCallback(() => {
    startedAt.current = Date.now();
    timer.current = setTimeout(leave, remaining.current);
  }, [leave]);

  const pause = useCallback(() => {
    if (leaving) return;
    clearTimeout(timer.current);
    remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current));
  }, [leaving]);

  useEffect(() => {
    run();
    return () => {
      clearTimeout(timer.current);
    };
  }, [run]);

  const hold = (on: { hover?: boolean; focus?: boolean }) => {
    const wasPaused = hovered.current || focused.current;
    if (on.hover !== undefined) hovered.current = on.hover;
    if (on.focus !== undefined) focused.current = on.focus;
    const paused = hovered.current || focused.current;
    if (leaving || paused === wasPaused) return;
    if (paused) pause();
    else run();
  };

  useGSAP(
    () => {
      const el = scope.current;
      if (!el) return;
      if (reduced.current) {
        if (leaving) gsap.to(el, { opacity: 0, duration: FADE_S });
        else gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: FADE_S });
        return;
      }
      if (leaving) {
        gsap.to(el, { yPercent: OFFSET_PCT, opacity: 0, duration: SLIDE_S, ease: "power2.in" });
      } else {
        gsap.fromTo(
          el,
          { yPercent: OFFSET_PCT, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: SLIDE_S, ease: "power2.out" },
        );
      }
    },
    { scope, dependencies: [leaving] },
  );

  const undo = entry.undo;
  return (
    <div
      ref={scope}
      className={`${styles["toast"]} frame-pill`}
      data-testid="toast"
      onMouseEnter={() => {
        hold({ hover: true });
      }}
      onMouseLeave={() => {
        hold({ hover: false });
      }}
      onFocus={() => {
        hold({ focus: true });
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) hold({ focus: false });
      }}
    >
      <span>{entry.text}</span>
      {undo ? (
        <button
          type="button"
          className={styles["action"]}
          data-testid="toast-undo"
          onClick={() => {
            clearTimeout(timer.current);
            undo();
            dismissToast(entry.id);
          }}
        >
          Undo
        </button>
      ) : null}
    </div>
  );
}

export function ToastHost() {
  const entry = useSyncExternalStore(subscribeToast, currentToast, () => null);
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={styles["region"]}
      data-testid="toast-region"
    >
      {entry ? <ToastItem key={entry.id} entry={entry} /> : null}
    </div>
  );
}
