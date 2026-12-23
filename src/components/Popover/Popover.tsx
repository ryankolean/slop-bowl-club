// Popover anchored to the control that opened it (spec: wedge popover, desktop legend and share
// sheet; Focus management). A modal dialog: it traps focus and returns it, Esc and a tap outside
// close it. Every close calls onClose, which callers wire to `setOverlay(null)` from useOverlay so
// the history entry pops. It stays mounted while it fades out.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { play } from "../../motion/registry.ts";
import { GUTTER, MOTION, SPACE } from "../../styles/tokens.ts";
import { FADE_SECONDS, Scrim, reducedMotion } from "../Scrim/index.ts";
import { useModal } from "../Sheet/useModal.ts";
import styles from "./Popover.module.css";

export type PopoverProps = {
  /** Names the test id: `popover-<id>`. */
  id: string;
  open: boolean;
  /** The dialog's accessible name. */
  label: string;
  /** The control it points at; it opens below it, or above when there is no room below. */
  anchor: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
};

const GAP = SPACE[1];

// Below the anchor when it fits, otherwise above; always inside the side gutters.
function place(panel: HTMLElement, anchor: HTMLElement): void {
  const a = anchor.getBoundingClientRect();
  const p = panel.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  const below = a.bottom + GAP;
  const top = below + p.height <= vh - GUTTER ? below : Math.max(GUTTER, a.top - GAP - p.height);
  const centered = a.left + a.width / 2 - p.width / 2;
  const left = Math.min(Math.max(GUTTER, centered), Math.max(GUTTER, vw - GUTTER - p.width));
  panel.style.top = `${Math.round(top)}px`;
  panel.style.left = `${Math.round(left)}px`;
}

export function Popover({ id, open, label, anchor, onClose, children }: PopoverProps) {
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);

  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Layout snaps into place before paint; only opacity and scale animate.
  // Content can grow while open (Save video appears once the encoder probe answers), so a size
  // change places it again; the observer lives only while it is open.
  useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !shown || !el || !anchor.current) return;
    place(el, anchor.current);
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(() => {
      if (anchor.current) place(el, anchor.current);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [open, shown, anchor]);

  useModal(panel, open && shown, onClose);

  useGSAP(
    () => {
      const el = panel.current;
      if (!el) return;
      const reduced = reducedMotion();
      gsap.killTweensOf(el);
      if (open) {
        // Through the C7 registry, so `finishAll()` (fixtures, navigation) lands it fully open.
        const tl = gsap.timeline();
        tl.fromTo(
          el,
          { opacity: 0, scale: reduced ? 1 : MOTION.press.scale },
          { opacity: 1, scale: 1, duration: FADE_SECONDS, ease: "power2.out" },
        );
        play(`popover-${id}`, tl);
        return;
      }
      // The close fade too, so `finishAll()` ends it and the popover unmounts. The unmount rides on
      // the tween, so finishing the tween alone (not its timeline) also lets it go.
      const tl = gsap.timeline();
      tl.to(el, {
        opacity: 0,
        duration: FADE_SECONDS,
        onComplete: () => {
          setShown(false);
        },
      });
      play(`popover-${id}`, tl);
    },
    { scope: root, dependencies: [open, shown] },
  );

  if (!shown) return null;

  return createPortal(
    <div ref={root} className={styles["root"]}>
      <Scrim visible={open} onClose={onClose} tone="clear" />
      <div
        ref={panel}
        className={`${styles["panel"]} frame-card`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        inert={!open}
        data-testid={`popover-${id}`}
        data-state={open ? "open" : "closing"}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
