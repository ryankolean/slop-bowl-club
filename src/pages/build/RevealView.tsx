// The Reveal inside the Build page. On a shared link it first plays the master replay on its bowl
// (spec, Sharing: "Opening a link plays the replay, then shows the Reveal"); a tap anywhere on the
// Reveal finishes it, and under reduced motion it jumps to the end.
import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { Reveal } from "../../components/Reveal/index.ts";
import { prefersReducedMotion } from "../../motion/reduced.ts";
import { masterReplay } from "../../motion/registry.ts";
import type { Timeline } from "../../motion/types.ts";
import styles from "./Build.module.css";

export type RevealViewProps = ComponentProps<typeof Reveal> & {
  /** Play the master replay on the bowl once, on mount. */
  replay: boolean;
  onReplayed: () => void;
};

export function RevealView({ replay, onReplayed, ...reveal }: RevealViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const tl = useRef<Timeline | null>(null);
  // Read once, on mount: `onReplayed` flips `replay` off while the replay is still playing, and
  // reacting to that would finish it on its first frame.
  const start = useRef({ replay, bowl: reveal.bowl, onReplayed });

  // Before paint, so the bowl never shows its finished state first.
  useLayoutEffect(() => {
    const { replay: play, bowl, onReplayed: played } = start.current;
    if (!play) return;
    const svg = host.current?.querySelector<SVGSVGElement>('[data-testid="bowl-stage"] > svg');
    if (!svg) return;
    const t = masterReplay(svg, bowl, { maxSeconds: 4, reduced: prefersReducedMotion() });
    tl.current = t;
    played();
    // Finished, not just stopped: a stopped replay would leave pieces at their from-state.
    return () => {
      t.progress(1);
      t.kill();
      if (tl.current === t) tl.current = null;
    };
  }, []);

  return (
    <div
      ref={host}
      className={styles["reveal"]}
      onPointerDownCapture={() => {
        tl.current?.progress(1);
      }}
    >
      <Reveal {...reveal} />
    </div>
  );
}
