// Component gallery for the `primitives` fixture (C9 `harness: "primitives"`). Each piece built
// before the shell adds `src/components/<Name>/<Name>.harness.tsx` with a default-exported
// component; the glob picks it up, so no task edits this file to add one.
import type { ComponentType } from "react";
import styles from "./PrimitivesHarness.module.css";

const modules = import.meta.glob<{ default: ComponentType }>("../components/**/*.harness.tsx", {
  eager: true,
});

const entries = Object.entries(modules)
  .map(([path, mod]) => ({
    name: (path.split("/").pop() ?? path).replace(".harness.tsx", ""),
    Demo: mod.default,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

export function PrimitivesHarness() {
  return (
    <main className={styles["harness"]} data-testid="primitives-harness">
      <h1 className={styles["title"]}>Primitives</h1>
      {entries.length === 0 ? (
        <p>No primitives yet.</p>
      ) : (
        entries.map(({ name, Demo }) => (
          <section key={name} className={styles["entry"]} data-testid={`primitives-${name}`}>
            <h2 className={styles["name"]}>{name}</h2>
            <Demo />
          </section>
        ))
      )}
    </main>
  );
}
