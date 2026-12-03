// The app frame: safe area, header, then the page. The frame is exactly 100dvh and never scrolls;
// a page scrolls inside `main`, and the builder keeps even that still (spec, Mobile layout).
import type { ReactNode } from "react";
import { Header } from "../Header/index.ts";
import styles from "./Shell.module.css";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className={styles["shell"]} data-testid="app-shell">
      <Header />
      <main className={styles["main"]}>{children}</main>
    </div>
  );
}

/** A plain page body for the route stubs until each page task fills its page. */
export function PagePlaceholder(p: { testId: string; title: string; children?: ReactNode }) {
  return (
    <section className={styles["page"]} data-testid={p.testId}>
      <h2 className={styles["pageTitle"]}>{p.title}</h2>
      {p.children}
    </section>
  );
}
