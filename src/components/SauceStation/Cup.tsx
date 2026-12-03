// The station's cup (W06 item 1, D01 item 2): a glass whose liquid shows the draft's mixed color.
// The liquid is one group that rises with each pick (translateY) and a wave that swirls (x); the
// station animates both through the data attributes. Decorative: the name and recipe are text.
import { useId } from "react";
import styles from "./SauceStation.module.css";

const GLASS = "M20 14 H100 L90 108 H30 Z";
/** Top of the liquid when the cup is full and how far it drops when nearly empty, in viewBox units. */
export const LIQUID_TOP = 34;
export const LIQUID_RANGE = 52;

export function Cup({ color }: { color: string | null }) {
  const clip = useId();
  return (
    <svg aria-hidden="true" className={styles["cup"]} viewBox="0 0 120 120" data-testid="sauce-cup">
      <defs>
        <clipPath id={clip}>
          <path d={GLASS} />
        </clipPath>
      </defs>
      <path d={GLASS} className={styles["glass"]} />
      <g clipPath={`url(#${clip})`}>
        <g data-cup-liquid="" style={{ opacity: color ? 1 : 0 }}>
          <rect x="0" y={LIQUID_TOP} width="120" height="120" style={{ fill: color ?? "none" }} />
          <path
            data-cup-wave=""
            className={styles["wave"]}
            d={`M-20 ${String(LIQUID_TOP + 12)} q 15 -8 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0`}
          />
        </g>
      </g>
      <path d={GLASS} className={styles["glassLine"]} />
    </svg>
  );
}
