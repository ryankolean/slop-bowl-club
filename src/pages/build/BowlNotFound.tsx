// W10, right frame: a `/s/` code that does not decode (spec, Codec). The empty bowl, a short line
// and one way forward: "Build your own" starts a fresh bowl in the builder.
import { BowlThumb } from "../../components/MyBowls/BowlThumb.tsx";
import styles from "./Build.module.css";

export function BowlNotFound({ onBuild }: { onBuild: () => void }) {
  return (
    <section className={styles["floor"]} data-testid="build-invalid" aria-labelledby="floor-title">
      <div className={styles["emptyBowl"]} aria-hidden="true">
        <BowlThumb bowl={null} sauces={[]} />
      </div>
      <h1 id="floor-title" className={styles["floorTitle"]}>
        This bowl hit the floor.
      </h1>
      <p className={styles["floorText"]}>The link is broken or from a newer version.</p>
      <button
        type="button"
        className={`${styles["next"]} frame-pill`}
        data-testid="build-invalid-own"
        onClick={onBuild}
      >
        Build your own
      </button>
    </section>
  );
}
