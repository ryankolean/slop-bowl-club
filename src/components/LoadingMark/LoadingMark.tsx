// The wedge mark as the loading sign, outside the builder only (brand guide, The motif): wedges fill
// clockwise from the top, 120 ms apart, each a 200 ms fade and scale from 0.6, then clear together
// and repeat while loading lasts. Reduced motion gets the static mark with the word beside it.
import { useGSAP } from "@gsap/react";
import { gsap } from "../../motion/gsap.ts";
import { useRef } from "react";
import { prefersReducedMotion } from "../../motion/reduced.ts";
import styles from "./LoadingMark.module.css";

// The six wedges of docs/brand/assets/logos/mark-mono.svg, clockwise from the top.
const WEDGES = [
  "M33.25 9.03A23 23 0 0 1 51.26 19.43L40.41 25.71A10.5 10.5 0 0 0 33.25 21.57Z",
  "M52.51 21.6A23 23 0 0 1 52.51 42.4L41.65 36.13A10.5 10.5 0 0 0 41.65 27.87Z",
  "M51.26 44.57A23 23 0 0 1 33.25 54.97L33.25 42.43A10.5 10.5 0 0 0 40.41 38.29Z",
  "M30.75 54.97A23 23 0 0 1 12.74 44.57L23.59 38.29A10.5 10.5 0 0 0 30.75 42.43Z",
  "M11.49 42.4A23 23 0 0 1 11.49 21.6L22.35 27.87A10.5 10.5 0 0 0 22.35 36.13Z",
  "M12.74 19.43A23 23 0 0 1 30.75 9.03L30.75 21.57A10.5 10.5 0 0 0 23.59 25.71Z",
] as const;

const STAGGER = 0.12;
const FILL = 0.2;
const CLEAR = 0.2;

type LoadingMarkProps = {
  /** Read by screen readers; shown beside the mark only under reduced motion. */
  label?: string;
};

export function LoadingMark({ label = "Loading" }: LoadingMarkProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = prefersReducedMotion();

  useGSAP(
    () => {
      if (reduced) return;
      const wedges = gsap.utils.toArray<SVGPathElement>("[data-wedge]");
      gsap
        .timeline({ repeat: -1 })
        .fromTo(
          wedges,
          { opacity: 0, scale: 0.6 },
          { opacity: 1, scale: 1, duration: FILL, stagger: STAGGER, ease: "power2.out" },
        )
        .to(wedges, { opacity: 0, duration: CLEAR, ease: "power1.in" }, `+=${STAGGER}`);
    },
    { scope: ref, dependencies: [reduced] },
  );

  return (
    <span ref={ref} className={styles["root"]} role="status" data-testid="loading-mark">
      <svg className={styles["mark"]} viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="28" className={styles["rim"]} />
        {WEDGES.map((d) => (
          <path key={d} d={d} className={styles["wedge"]} data-wedge="" />
        ))}
      </svg>
      <span className={reduced ? styles["label"] : styles["sr"]}>{label}</span>
    </span>
  );
}
