// What shows in place of a page that could not load or broke while rendering (T21c). The header
// stays, so the rest of the app is one tap away. The title takes focus, since the page the person
// asked for is not there to take it.
import { useEffect, useRef } from "react";
import { BOWL } from "../../art/types.ts";
import { VECTOR_BOWL } from "../../art/vectorBowl.ts";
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

/** The empty bowl as plain shapes: this screen shows when files are missing, so it loads none. */
function EmptyBowl() {
  const { cx, cy, rx, ry } = BOWL.shadow;
  const { body, rim, inside, line } = VECTOR_BOWL;
  const size = String(BOWL.size);
  return (
    <svg className={styles["bowl"]} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <ellipse className={styles["shadow"]} cx={cx} cy={cy} rx={rx} ry={ry} />
      <g className={styles["clay"]} strokeWidth={line} strokeLinejoin="round">
        <path d={body} />
        <ellipse {...rim} />
        <ellipse className={styles["inside"]} {...inside} />
      </g>
    </svg>
  );
}

export function PageError({ missing }: { missing: boolean }) {
  const title = useRef<HTMLHeadingElement>(null);
  const copy = missing ? COPY.missing : COPY.broken;

  useEffect(() => {
    title.current?.focus();
  }, []);

  return (
    <section className={styles["page"]} data-testid="page-error" aria-labelledby="page-error-title">
      <EmptyBowl />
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
        className={`${styles["reload"]} frame-pill`}
        data-testid="page-error-reload"
        onClick={reloadPage}
      >
        Reload
      </button>
    </section>
  );
}
