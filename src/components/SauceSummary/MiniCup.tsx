// The station's dipping cup, small and still, filled with the sauce's mixed color (W17 summary card
// and launch pad). Decorative: the sauce name and components are always shown as text beside it.
import styles from "./SauceSummary.module.css";

const RIM =
  "M2.6 18.2C2.6 13 10.3 8.9 20.1 8.8 29.8 8.8 37.4 13 37.4 18 37.3 23.2 29.6 27.3 19.9 27.3 10.2 27.2 2.7 23.2 2.6 18.2Z";
const WALL =
  "M2.6 18.2C3.4 25.4 7.4 34 12 37.6 16.8 40 23.6 39.9 28 37.5 32.6 34 36.6 25.4 37.4 18Z";

export function MiniCup({ color }: { color: string | null }) {
  return (
    <svg aria-hidden="true" className={styles["cup"]} viewBox="0 0 40 48">
      <path d={WALL} className={styles["cupGlass"]} />
      <path
        d="M37.4 18C36.6 25.4 32.6 34 28 37.5 25.8 38.7 23 39.3 20.2 39.3 26.8 37 30.6 31.6 31.6 25 35.2 23.2 37.3 20.8 37.4 18Z"
        className={styles["cupShade"]}
      />
      <path d={WALL} className={styles["cupLine"]} />
      <path d={RIM} className={styles["cupGlass"]} />
      <ellipse cx="20" cy="18.6" rx="13" ry="5.4" className={styles["cupShade"]} />
      {color && <ellipse cx="20" cy="18.8" rx="13" ry="5.2" style={{ fill: color }} />}
      <path d={RIM} className={styles["cupLine"]} />
    </svg>
  );
}
