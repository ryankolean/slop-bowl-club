// Bottom sheet (spec: Gestures, Focus management; W04, W21). A modal dialog over a scrim. It follows
// a drag on the handle and closes when released past 30% of its height or flicked down; the scrim
// and Esc close it too. Every close calls onClose, which callers wire to `setOverlay(null)` from
// useOverlay so the history entry pops. It stays mounted while it animates out.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FADE_SECONDS, SLIDE_SECONDS, Scrim, reducedMotion } from "../Scrim/index.ts";
import styles from "./Sheet.module.css";
import { useModal } from "./useModal.ts";

/** Released past this fraction of the sheet's height, a drag closes it (W21). */
export const CLOSE_FRACTION = 0.3;
/** A release moving down faster than this (px per ms) is a flick and closes it (W21). */
export const FLICK_PX_PER_MS = 0.5;

export type SheetProps = {
  /** Names the test ids: `sheet-<id>` and `sheet-<id>-handle`. */
  id: string;
  open: boolean;
  /** The dialog's accessible name. */
  label: string;
  onClose: () => void;
  children: ReactNode;
};

type Drag = { startY: number; lastY: number; lastT: number; speed: number; height: number };

export function Sheet({ id, open, label, onClose, children }: SheetProps) {
  // Mounted from open until the exit animation ends.
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);

  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  useModal(panel, open && shown, onClose);

  useGSAP(
    () => {
      const el = panel.current;
      if (!el) return;
      const reduced = reducedMotion();
      gsap.killTweensOf(el);
      if (open) {
        if (reduced) gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: FADE_SECONDS });
        else
          gsap.fromTo(
            el,
            { yPercent: 100 },
            { yPercent: 0, y: 0, duration: SLIDE_SECONDS, ease: "power3.out" },
          );
        return;
      }
      const done = () => {
        setShown(false);
      };
      if (reduced) gsap.to(el, { opacity: 0, duration: FADE_SECONDS, onComplete: done });
      else
        gsap.to(el, {
          yPercent: 100,
          duration: SLIDE_SECONDS,
          ease: "power2.in",
          onComplete: done,
        });
    },
    { scope: root, dependencies: [open, shown] },
  );

  const settle = () => {
    gsap.to(panel.current, {
      y: 0,
      duration: reducedMotion() ? 0 : SLIDE_SECONDS,
      ease: "power3.out",
    });
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!open || (e.pointerType === "mouse" && e.button !== 0)) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // jsdom and some older engines lack pointer capture; moves still arrive on the handle.
    }
    gsap.killTweensOf(panel.current, "y");
    const height = panel.current?.getBoundingClientRect().height ?? 0;
    drag.current = {
      startY: e.clientY,
      lastY: e.clientY,
      lastT: performance.now(),
      speed: 0,
      height,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const now = performance.now();
    d.speed = (e.clientY - d.lastY) / Math.max(1, now - d.lastT);
    d.lastY = e.clientY;
    d.lastT = now;
    gsap.set(panel.current, { y: Math.max(0, e.clientY - d.startY) });
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const travel = Math.max(0, e.clientY - d.startY);
    if (travel > CLOSE_FRACTION * d.height || d.speed > FLICK_PX_PER_MS) onClose();
    else settle();
  };

  const onPointerCancel = () => {
    if (!drag.current) return;
    drag.current = null;
    settle();
  };

  if (!shown) return null;

  return createPortal(
    <div ref={root} className={styles["root"]}>
      <Scrim visible={open} onClose={onClose} />
      <div
        ref={panel}
        className={`${styles["panel"]} frame-sheet`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        inert={!open}
        data-testid={`sheet-${id}`}
        data-state={open ? "open" : "closing"}
      >
        <div
          className={styles["handle"]}
          aria-hidden="true"
          data-testid={`sheet-${id}-handle`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        />
        <div className={styles["body"]}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
