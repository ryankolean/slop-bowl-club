// First visit (spec, First visit; W02): step 1 shows "Pick a base. Watch it drop." under the bowl
// until the first pick, then it fades; after about 4 s with no input on step 1 the first card
// wiggles once (not under reduced motion). It wraps the builder's bowl art and keeps the same tree
// whether or not the prompt shows, so the Bowl never remounts in the middle of an entrance.
import { useGSAP } from "@gsap/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { gsap } from "../../motion/gsap.ts";
import { prefersReducedMotion } from "../../motion/reduced.ts";
import { play } from "../../motion/registry.ts";
import { listBowls } from "../../state/myBowls.ts";
import { MOTION } from "../../styles/tokens.ts";
import styles from "./FirstVisit.module.css";

gsap.registerPlugin(useGSAP);

export const FIRST_VISIT_PROMPT = "Pick a base. Watch it drop.";

const FIRST_CARD = '[data-testid="grid"] > [data-testid^="card-"]';
const INPUTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
// One small rock either way, then back: a nudge, not a shake (that one means "no").
const WIGGLE_DEG = 3;
const WIGGLE_LEG_SECONDS = 0.08;

export type FirstVisitProps = {
  /** The builder is on step 1 (Base). */
  first: boolean;
  /** Nothing is in the bowl yet. */
  empty: boolean;
  children: ReactNode;
};

export function FirstVisit({ first, empty, children }: FirstVisitProps) {
  const root = useRef<HTMLDivElement>(null);
  // The prompt belongs to the first pick only: once anything is picked it stays gone. Saved bowls
  // mark a returning visitor (as on the landing), who never gets it.
  const [picked, setPicked] = useState(() => !empty || listBowls().length > 0);
  if (!empty && !picked) setPicked(true);
  const waiting = first && empty && !picked;
  const wiggled = useRef(false);
  const { contextSafe } = useGSAP({ scope: root });

  useEffect(() => {
    if (!waiting || wiggled.current || prefersReducedMotion()) return;
    const wiggle = contextSafe(() => {
      const card = document.querySelector<HTMLElement>(FIRST_CARD);
      if (!card) return;
      wiggled.current = true;
      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(card, { rotation: 0 });
        },
      });
      tl.to(card, { rotation: WIGGLE_DEG, duration: WIGGLE_LEG_SECONDS, ease: "sine.out" })
        .to(card, { rotation: -WIGGLE_DEG, duration: WIGGLE_LEG_SECONDS * 2, ease: "sine.inOut" })
        .to(card, { rotation: 0, duration: WIGGLE_LEG_SECONDS, ease: "sine.in" });
      play(`${card.dataset["testid"] ?? "card"}-wiggle`, tl);
    });
    let timer = window.setTimeout(wiggle, MOTION.wiggleAt);
    // Any input restarts the wait: the nudge is for someone who has not started yet.
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(wiggle, MOTION.wiggleAt);
    };
    for (const e of INPUTS) document.addEventListener(e, restart, { passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const e of INPUTS) document.removeEventListener(e, restart);
    };
  }, [waiting, contextSafe]);

  return (
    <div ref={root} className={styles["wrap"]}>
      {children}
      <p
        className={styles["prompt"]}
        data-testid="first-visit-prompt"
        data-visible={String(waiting)}
        aria-hidden={!waiting}
      >
        {FIRST_VISIT_PROMPT}
      </p>
    </div>
  );
}
