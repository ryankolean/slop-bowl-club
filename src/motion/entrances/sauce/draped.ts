// Medium: a coat and its drips, creamy or clear.
import { flow, rimmed, spread, stream } from "./flow.ts";
import { poolOf, scaled, type Rig } from "./rig.ts";
import { beat, FALL, IN, IN_OUT, mix, OUT, through, type Pose, type Pt } from "./time.ts";

/** Where it lands. */
const TOP: Pt = [-14, -140];
/** Each drip's way down, from inside the coat to past its bead: how wide, and when it lets go. */
const DRIPS: readonly { way: readonly Pt[]; wide: number; from: number; seconds: number }[] = [
  {
    way: [
      [-126, -112],
      [-126, -60],
      [-119, -14],
    ],
    wide: 58,
    from: 0.16,
    seconds: 0.42,
  },
  {
    way: [
      [-69, -128],
      [-69, -60],
      [-69, -8],
    ],
    wide: 58,
    from: 0.1,
    seconds: 0.42,
  },
  {
    way: [
      [-13, -128],
      [-13, -80],
      [-13, -36],
    ],
    wide: 50,
    from: 0.15,
    seconds: 0.39,
  },
  {
    way: [
      [33, -128],
      [33, -60],
      [33, -6],
    ],
    wide: 56,
    from: 0.12,
    seconds: 0.44,
  },
  {
    way: [
      [106, -118],
      [102, -76],
      [92, -44],
    ],
    wide: 60,
    from: 0.18,
    seconds: 0.4,
  },
];

/** Where a drip runs on to, meets the food and spreads, for a pool to either side. */
const POOLS = {
  left: {
    feeds: 1,
    way: [
      [-69, 30],
      [-69, 86],
    ],
    at: [-69, 88],
    middle: [-52, 88],
    rx: 175,
    ry: 58,
  },
  right: {
    feeds: 3,
    way: [
      [37, 30],
      [41, 82],
    ],
    at: [41, 84],
    middle: [62, 84],
    rx: 170,
    ry: 56,
  },
} as const satisfies Record<
  string,
  { feeds: number; way: readonly Pt[]; at: Pt; middle: Pt; rx: number; ry: number }
>;

/**
 * Spreads from where it lands, the drips let go of the edge one by one, and one runs on into a pool. The
 * finished sauce is uncovered by one growing shape, so on the way it is always one body with one edge.
 */
export function draped(rig: Rig): Pose {
  const pool = rig.named("pool").length ? POOLS[poolOf(rig) === "right" ? "right" : "left"] : null;
  const front = rimmed(rig, () => {
    const coat = spread([-12, -116], 178, 72, TOP);
    // It never spreads as an even disc: two tongues run ahead of the rest.
    const tongues = [
      { ...spread([-78, -110], 84, 36, TOP), from: FALL + 0.02 },
      { ...spread([62, -114], 92, 36, TOP), from: FALL + 0.05 },
    ];
    const drips = DRIPS.map((d) => ({ ...d, ...flow(d.way, d.wide) }));
    const run = pool ? flow([[pool.way[0][0], -64], ...pool.way], 56) : null;
    const lake = pool ? spread(pool.middle, pool.rx, pool.ry, pool.at) : null;
    return {
      nodes: [coat, ...tongues, ...drips, run, lake].flatMap((s) => (s ? [s.node] : [])),
      to: (t, rim) => {
        // First out over the brow; then its own weight pulls the edge down.
        const across = t > FALL ? mix(0.1, 1, beat(t, FALL, 0.24, OUT)) : 0;
        const down =
          t > FALL
            ? mix(0.24, 0.68, beat(t, FALL, 0.24, OUT)) + 0.32 * beat(t, 0.3, 0.24, IN_OUT)
            : 0;
        coat.to(across, down, rim);
        for (const f of tongues) {
          const p = beat(t, f.from, 0.15, OUT);
          f.to(p && mix(0.1, 1, p), p && mix(0.2, 1, p), rim);
        }
        for (const d of drips) d.to(beat(t, d.from, d.seconds, IN_OUT), rim);
        run?.to(beat(t, 0.37, 0.14, IN), rim);
        const full = beat(t, 0.48, 0.2, OUT);
        if (full > 0) lake?.to(mix(0.16, 1, full), mix(0.34, 1, full), rim);
        else lake?.to(0);
      },
    };
  });
  const glaze = rig.sauce.getAttribute("data-look") === "glaze";
  const falling = stream(rig, glaze ? 8.5 : 12, 0.36);
  return (t) => {
    front(t);
    falling(t, [mix(-14, -30, beat(t, FALL, 0.3, IN_OUT)), -128]);
    // It sinks a little under its own weight, and comes back.
    const tall = through(t, [0.2, 1.03], [0.42, 0.985], [0.6, 1]);
    for (const part of rig.parts) rig.move(part, scaled([0, -100], 1, tall));
    // The lights lie where the settled sauce catches them, so they wait until it has spread that far.
    for (const part of rig.named("highlight")) rig.fade(part, beat(t, 0.24, 0.16));
  };
}
