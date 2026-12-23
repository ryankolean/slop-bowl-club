// Thin.
import { flow, spread, stream } from "./flow.ts";
import { n, scaled, type Rig } from "./rig.ts";
import { beat, FALL, FAST_OUT, IN, IN_OUT, mix, type Pose, type Pt } from "./time.ts";

/** Its runs: the two long ones, which reach the pool if there is one, then the two short ones. */
const LONG = {
  pool: [
    [
      [-43, -100],
      [-49, -52],
      [-45, 0],
      [-47, 62],
    ],
    [
      [67, -90],
      [77, -50],
      [75, -12],
      [71, 58],
    ],
  ],
  none: [
    [
      [-43, -100],
      [-49, -62],
      [-46, -16],
    ],
    [
      [67, -90],
      [77, -60],
      [74, -30],
    ],
  ],
} as const;
const SHORT = [
  [
    [-91, -108],
    [-103, -74],
    [-101, -38],
  ],
  [
    [7, -96],
    [13, -54],
    [10, -26],
  ],
] as const;

/** Splashes flat, is down the topping at once, and spreads out where the runs arrive. */
export function wet(rig: Rig): Pose {
  const pool = rig.named("pool");
  const [glints, poolGlints] = [
    rig.named("highlight").slice(-1),
    rig.named("highlight").slice(0, -1),
  ];
  const top: Pt = [-5, -140];
  const film = spread([-5, -128], 160, 66);
  const runs = [...(pool.length ? LONG.pool : LONG.none), ...SHORT].map((pts, i) => ({
    ...flow(pts, 40),
    from: 0.13 + 0.035 * i,
  }));
  rig.mask(rig.named("body"), [film.node, ...runs.map((r) => r.node)]);
  const at: Pt = [-47, 62];
  const pour = stream(rig, 4.5, 0.26);
  return (t) => {
    pour(t, [mix(-5, 20, beat(t, FALL, 0.2, IN_OUT)), -140]);
    const splash = beat(t, FALL * 0.8, 0.13, FAST_OUT);
    for (const part of rig.named("body"))
      rig.move(
        part,
        splash > 0 ? scaled(top, mix(0.15, 1, splash), mix(0.3, 1, splash)) : "scale(0)",
      );
    for (const r of runs) r.to(beat(t, r.from, 0.16, IN_OUT));
    for (const part of rig.named("drips")) {
      const fall = beat(t, 0.4, 0.12, IN);
      rig.move(part, `translate(0 ${n(-24 * (1 - fall))})`);
      rig.fade(part, beat(t, 0.38, 0.04));
    }
    const full = beat(t, 0.27, 0.31, FAST_OUT);
    for (const part of pool) {
      rig.move(part, full > 0 ? scaled(at, mix(0.12, 1, full), mix(0.3, 1, full)) : "scale(0)");
      // The stain it soaks into the rice comes after the sauce.
      const stain = part.children[0];
      if (stain instanceof SVGElement && part.children.length > 1)
        rig.fade(stain, beat(t, 0.44, 0.16));
    }
    for (const part of glints) rig.fade(part, beat(t, 0.34, 0.1));
    for (const part of poolGlints) rig.fade(part, beat(t, 0.48, 0.1));
  };
}
