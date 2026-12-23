// Thick, spooned.
import type { Rig } from "./rig.ts";
import { scaled } from "./rig.ts";
import { beat, IN, through, type Pose } from "./time.ts";

/** Each layer drops, squashes as it lands and presses the ones below; the spoon pulls the peak up last. */
export function mound(rig: Rig): Pose {
  const tiers = rig.named("body");
  const shine = rig.named("highlight");
  const feet: readonly number[] = [18, -16, -56];
  const land: readonly number[] = [0.1, 0.23, 0.36];
  /** Off the spoon it is a lump, narrower than the layer it flattens into. */
  const slim: readonly number[] = [0.36, 0.5, 0.75];
  return (t) => {
    // What a landing does to every layer already down.
    const press = through(
      t,
      [0.23, 1],
      [0.27, 0.93],
      [0.36, 1],
      [0.4, 0.94],
      [0.5, 1.015],
      [0.64, 1],
    );
    tiers.forEach((tier, i) => {
      const down = land[i] ?? 0;
      const foot = feet[i] ?? 0;
      const fall = beat(t, down - 0.1, 0.1, IN);
      const last = i === tiers.length - 1;
      const tall = through(
        t,
        [down - 0.1, 1.45],
        [down, 1.3],
        [down + 0.05, 0.74],
        [down + 0.13, last ? 1.24 : 1.03],
        [down + (last ? 0.22 : 0.18), last ? 0.95 : 1],
        [0.64, 1],
      );
      const wide = through(
        t,
        [down - 0.1, slim[i] ?? 1],
        [down, (slim[i] ?? 1) + 0.16],
        [down + 0.05, 1.12],
        [down + 0.13, last ? 0.95 : 0.99],
        [down + 0.2, 1],
      );
      // The layers below give way under this one, so its own foot sinks with them.
      const sink = down < t ? (foot - 18) * (press - 1) : 0;
      rig.move(
        tier,
        scaled([0, foot], wide, tall * (down < t ? press : 1), sink - 130 * (1 - fall)),
      );
      rig.fade(tier, beat(t, down - 0.1, 0.04));
    });
    for (const part of shine) rig.fade(part, beat(t, 0.5, 0.12));
  };
}
