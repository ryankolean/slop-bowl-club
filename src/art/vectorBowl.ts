// The bowl as plain shapes, apart from geometry.ts, which loads the whole art catalog: the page error
// screen is in the first download and must not bring that along.
import { BOWL } from "./types.ts";

/**
 * The bowl drawn in vector at this camera, for a placeholder: its photo is seen from straight above,
 * so it cannot stand in for a deep bowl. The outside wall and foot, the rim, then the inside.
 */
export const VECTOR_BOWL = {
  body: "M75 420C80 620 210 770 335 820C335 850 330 872 340 880C400 907 600 907 660 880C670 872 665 850 665 820C790 770 920 620 925 420Z",
  rim: { cx: BOWL.cx, cy: BOWL.rim.cy, rx: 425, ry: 236 },
  inside: { cx: BOWL.cx, cy: BOWL.rim.cy, rx: BOWL.rim.rx, ry: BOWL.rim.ry },
  line: 5,
} as const;
