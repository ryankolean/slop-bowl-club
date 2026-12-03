// The layer behind a sheet or popover. A tap on it closes the overlay; callers pass the same
// onClose as Esc and the swipe, so every close pops the history entry (spec, Gestures).
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useRef } from "react";
import { FADE_SECONDS, SLIDE_SECONDS, reducedMotion } from "./overlayMotion.ts";
import styles from "./Scrim.module.css";

export type ScrimProps = {
  /** False while the overlay above it animates out: the scrim fades and lets taps through. */
  visible: boolean;
  onClose: () => void;
  /** "clear" catches outside taps without dimming (popovers). */
  tone?: "dim" | "clear";
};

export function Scrim({ visible, onClose, tone = "dim" }: ScrimProps) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.to(ref.current, {
        opacity: visible ? 1 : 0,
        duration: reducedMotion() ? FADE_SECONDS : SLIDE_SECONDS,
        ease: "power2.out",
      });
    },
    { scope: ref, dependencies: [visible] },
  );

  return (
    <div
      ref={ref}
      className={styles["scrim"]}
      data-tone={tone}
      data-visible={String(visible)}
      data-testid="scrim"
      aria-hidden="true"
      onClick={visible ? onClose : undefined}
    />
  );
}
