// A small static cup filled with the sauce's mixed color (W17 summary card and launch pad).
// Decorative: the sauce name and components are always shown as text beside it.
import styles from "./SauceSummary.module.css";

export function MiniCup({ color }: { color: string | null }) {
  return (
    <svg aria-hidden="true" className={styles["cup"]} viewBox="0 0 40 48">
      <path d="M6 6 H34 L30 44 H10 Z" className={styles["cupGlass"]} />
      {color && <path d="M7.5 20 H32.5 L30 44 H10 Z" style={{ fill: color }} />}
      <path d="M6 6 H34 L30 44 H10 Z" className={styles["cupLine"]} />
    </svg>
  );
}
