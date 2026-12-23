// The station's cup (W06 item 1, D01 item 2): a round ceramic dipping cup seen from slightly above,
// as the sauce art is, holding the draft's mixed color. The liquid is one group that rises with each
// pick (translateY) and a shine that swirls (x); the station animates both through the data
// attributes. Decorative: the name and recipe are text.
import { useId } from "react";
import styles from "./SauceStation.module.css";

const RIM =
  "M8.2 50.4C8 37 31 26.2 60.3 26 89.5 26 112 36.6 112 49.8 111.8 63.2 88.6 74.2 59.7 74 31 74 8.3 63.6 8.2 50.4Z";
const OPENING =
  "M15.3 50.7C15.3 40 35 31.6 60.2 31.5 85 31.5 104.8 40.2 104.8 50.6 104.7 61 84.6 69.6 59.8 69.5 35 69.5 15.4 61 15.3 50.7Z";
const WALL =
  "M8.2 50.4C10 66.4 22.4 90.2 36 98.5 50 104.5 71 104.3 84.4 98.2 98 89.6 110 66 112 49.8Z";
const SHADE =
  "M112 49.8C110 66 98 89.6 84.4 98.2 77.6 101.3 70 102.7 62 102.8 80.6 97.4 92 84.4 95.6 68.4 105.4 63.8 111.8 57.4 112 49.8Z";
/** How far the surface sits below full when the cup is nearly empty, in viewBox units. Deeper and
    the front of the rim would hide it. */
export const LIQUID_RANGE = 14;

export function Cup({ color }: { color: string | null }) {
  const clip = useId();
  return (
    <svg aria-hidden="true" className={styles["cup"]} viewBox="0 0 120 120" data-testid="sauce-cup">
      <defs>
        <clipPath id={clip}>
          <path d={OPENING} />
        </clipPath>
      </defs>
      <path d={WALL} className={styles["glass"]} />
      <path d={SHADE} className={styles["glassShade"]} />
      <path d={WALL} className={styles["glassLine"]} />
      <path d={RIM} className={styles["glass"]} />
      <path d={OPENING} className={styles["glassShade"]} />
      <g clipPath={`url(#${clip})`}>
        <g data-cup-liquid="" style={{ opacity: color ? 1 : 0 }}>
          <ellipse cx="60" cy="53" rx="43" ry="16.5" style={{ fill: color ?? "none" }} />
          <path
            data-cup-wave=""
            className={styles["wave"]}
            d="M31 47.5c5-4.2 12.4-6.6 21-7.2M88 59.4c-4.6 3-10 4.8-16.4 5.6"
          />
        </g>
      </g>
      <path d={OPENING} className={styles["glassLine"]} />
      <path d={RIM} className={styles["glassLine"]} />
    </svg>
  );
}
