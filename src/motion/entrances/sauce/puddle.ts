// Any sauce on the base alone.
import type { SauceLook } from "../../../lib/sauceLook.ts";
import { stream } from "./flow.ts";
import { scaled, type Rig } from "./rig.ts";
import { beat, FALL, FAST_OUT, LINEAR, mix, OUT, POUR_SECONDS, type Pose } from "./time.ts";

/** Lands in the middle and levels out: first wide, then deep, slower the thicker it is. */
export function puddle(rig: Rig, look: SauceLook): Pose {
  const thin = look === "wet";
  const shine = rig.named("highlight");
  const pour = stream(rig, thin ? 4.5 : look === "glaze" ? 9 : 13, thin ? 0.26 : 0.38);
  const seconds = POUR_SECONDS[look] - FALL;
  const ease = thin ? FAST_OUT : OUT;
  return (t) => {
    pour(t, [-10, -6]);
    const p = beat(t, FALL, seconds, ease);
    const by =
      p > 0
        ? scaled([-10, 0], mix(0.1, 1, p), mix(0.16, 1, beat(t, FALL, seconds, LINEAR) ** 0.6))
        : "scale(0)";
    for (const part of rig.parts) rig.move(part, by);
    for (const part of shine) rig.fade(part, beat(t, seconds * 0.55, 0.16));
  };
}
