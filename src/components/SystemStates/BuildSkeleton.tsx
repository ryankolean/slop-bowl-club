// W20 A: the builder's loading state. Header and blocks at the shell's final sizes (C8 zones), so
// nothing jumps when the real screen paints. No spinners in the builder.
import styles from "./SystemStates.module.css";

const CARDS = 4;

export function BuildSkeleton() {
  return (
    <div className={styles["skeleton"]} aria-busy="true" data-testid="skeleton-build">
      <p className={styles["hidden"]}>Loading the builder</p>
      <div className={styles["header"]} data-testid="skeleton-header" aria-hidden="true">
        Slop Bowl Club
      </div>
      <div className={styles["body"]} aria-hidden="true">
        <div className={styles["bowl"]} data-testid="skeleton-bowl">
          <div className={styles["disc"]} />
        </div>
        <div className={styles["steps"]}>
          <div className={`${styles["row"]} frame-pill`} data-testid="skeleton-row" />
          <div className={`${styles["row"]} frame-pill`} data-testid="skeleton-row" />
          <div className={styles["grid"]}>
            {Array.from({ length: CARDS }, (_, i) => (
              <div key={i} className={`${styles["card"]} frame-card`} data-testid="skeleton-card" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
