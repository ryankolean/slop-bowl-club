// 1 to 5 spoons (spec, Community (M2) Rate; W16 item 2). One vote per browser per bowl, and a new
// tap replaces it. Five plain buttons, so each is one Tab stop and says what it does; a polite
// status line reads the result. Spoons fill with a short pour (scale from the bottom), a fade under
// reduced motion. The spoons show the new vote at once and fall back to the old one if it fails.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useId, useRef, useState } from "react";
import { play } from "../../motion/registry.ts";
import { prefersReducedMotion } from "../../motion/reduced.ts";
import { REDUCED_FADE_SECONDS } from "../../motion/types.ts";
import type { Stars } from "./community.ts";
import styles from "./Spoons.module.css";

gsap.registerPlugin(useGSAP);

const ALL: readonly Stars[] = [1, 2, 3, 4, 5];
const POUR_SECONDS = 0.22;
const POUR_STAGGER = 0.06;

export const SPOONS_COPY = {
  title: "Rate this slop",
  empty: "Tap a spoon to rate.",
  pending: "Pouring your vote...",
  failed: "That vote spilled. Try again.",
  mine: (n: number) => `You gave it ${String(n)}. Tap to change.`,
} as const;

export type SpoonsProps = {
  /** The caller's own stars, or null when this browser has not rated the bowl. */
  mine: Stars | null;
  /** Resolves true once the vote is stored. */
  onRate: (stars: Stars) => Promise<boolean>;
};

/** The spoon's bowl: an oval a hand might draw, about 30 by 32 units. */
const BOWL =
  "M5.1 18.3C5 9.2 11.4 2.1 20.2 2 28.7 2 35 9.4 35 18.1 34.8 27 28.6 34 19.8 34 11.3 33.9 5.2 26.9 5.1 18.3Z";

function Spoon({ filled }: { filled: boolean }) {
  // A url() reference needs a plain id; React's ids carry punctuation.
  const clip = `spoon-${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;
  return (
    <svg className={styles["spoon"]} viewBox="0 0 40 48" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clip}>
          <path d={BOWL} />
        </clipPath>
      </defs>
      <path
        className={styles["handle"]}
        d="M17.4 33.4c.3 4.1 0 7.9-.4 11.1.1 2.6 5.8 2.7 6 .1-.4-3.4-.6-7.1-.3-11.3z"
      />
      <path className={styles["bowl"]} d={BOWL} />
      <g clipPath={`url(#${clip})`}>
        <rect
          className={styles["fill"]}
          data-spoon-fill=""
          data-filled={String(filled)}
          x="4"
          y="1"
          width="32"
          height="34"
        />
      </g>
      <path className={styles["rim"]} d={BOWL} />
    </svg>
  );
}

export function Spoons({ mine, onRate }: SpoonsProps) {
  const scope = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [pending, setPending] = useState<Stars | null>(null);
  const [failed, setFailed] = useState(false);
  const shown = pending ?? mine ?? 0;
  const before = useRef(shown);

  // Pour only the spoons that just filled; emptied ones snap (layout snaps, spec Motion).
  useGSAP(
    () => {
      const from = before.current;
      before.current = shown;
      if (shown <= from || !scope.current) return;
      const fills = Array.from(
        scope.current.querySelectorAll<SVGRectElement>("[data-spoon-fill]"),
      ).slice(from, shown);
      const t = gsap.timeline();
      if (prefersReducedMotion()) {
        t.fromTo(fills, { opacity: 0 }, { opacity: 1, duration: REDUCED_FADE_SECONDS });
      } else {
        t.fromTo(
          fills,
          { scaleY: 0 },
          { scaleY: 1, duration: POUR_SECONDS, stagger: POUR_STAGGER, ease: "power2.out" },
        );
      }
      // The CSS holds the end state, so a finished or killed pour never leaves inline styles.
      t.eventCallback("onComplete", () => {
        gsap.set(fills, { clearProps: "transform,opacity" });
      });
      play("spoons", t);
    },
    { scope, dependencies: [shown] },
  );

  const rate = (stars: Stars) => {
    if (pending !== null) return;
    setFailed(false);
    setPending(stars);
    void onRate(stars).then((ok) => {
      setPending(null);
      if (!ok) setFailed(true);
    });
  };

  const status =
    pending !== null
      ? SPOONS_COPY.pending
      : failed
        ? SPOONS_COPY.failed
        : mine !== null
          ? SPOONS_COPY.mine(mine)
          : SPOONS_COPY.empty;

  return (
    <div className={`${styles["spoons"]} frame-card`} data-testid="spoons" ref={scope}>
      <h2 id={titleId} className={styles["title"]}>
        {SPOONS_COPY.title}
      </h2>
      <div
        role="group"
        aria-labelledby={titleId}
        aria-busy={pending !== null}
        className={styles["row"]}
      >
        {ALL.map((n) => (
          <button
            key={n}
            type="button"
            className={styles["button"]}
            data-testid={`spoons-${String(n)}`}
            aria-label={`${String(n)} ${n === 1 ? "spoon" : "spoons"}`}
            aria-pressed={(pending ?? mine) === n}
            aria-disabled={pending !== null ? "true" : undefined}
            onClick={() => {
              rate(n);
            }}
          >
            <Spoon filled={n <= shown} />
          </button>
        ))}
      </div>
      <p className={styles["status"]} role="status" data-testid="spoons-status">
        {status}
      </p>
    </div>
  );
}
