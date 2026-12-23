// What shows in place of a page that could not load or broke while rendering (T21c). The header
// stays, so the rest of the app is one tap away. The title takes focus, since the page the person
// asked for is not there to take it.
import { useEffect, useRef } from "react";
import { reloadPage } from "../../platform/recovery.ts";
import styles from "./PageError.module.css";

const COPY = {
  missing: {
    title: "This page got stuck in the kitchen.",
    text: "Check your connection, then reload to try again.",
  },
  broken: {
    title: "Well, that spilled.",
    text: "Something broke on our side. A reload usually cleans it up.",
  },
} as const;

export function PageError({ missing }: { missing: boolean }) {
  const title = useRef<HTMLHeadingElement>(null);
  const copy = missing ? COPY.missing : COPY.broken;

  useEffect(() => {
    title.current?.focus();
  }, []);

  return (
    <section className={styles["page"]} data-testid="page-error" aria-labelledby="page-error-title">
      <div className={styles["bowl"]} aria-hidden="true" />
      <h2
        id="page-error-title"
        ref={title}
        tabIndex={-1}
        className={styles["title"]}
        aria-describedby="page-error-text"
      >
        {copy.title}
      </h2>
      <p id="page-error-text" className={styles["text"]}>
        {copy.text}
      </p>
      <button
        type="button"
        className={styles["reload"]}
        data-testid="page-error-reload"
        onClick={reloadPage}
      >
        Reload
      </button>
    </section>
  );
}
