// Thick, squeezed.
import { flow, rimmed, spread, stream } from "./flow.ts";
import { scaled, type Rig } from "./rig.ts";
import { beat, FALL, IN_OUT, mix, OUT, through, type Pose, type Pt } from "./time.ts";

/** The line the bottle follows: the turns the shape was drawn with, rounded off the same way. */
const SQUEEZE: readonly Pt[] = (() => {
  const turns: readonly Pt[] = [
    [-167, -34],
    [-129, -152],
    [-93, -22],
    [-53, -168],
    [-13, -12],
    [25, -164],
    [67, -24],
    [101, -134],
    [131, -60],
  ];
  const pts = turns.flatMap(([x, y], i): Pt[] => {
    if (i === 0 || i === turns.length - 1) return [[x, y]];
    const side = y + (i % 2 ? 5 : -5);
    return [
      [x - 9, side],
      [x, y],
      [x + 9, side],
    ];
  });
  const at = (i: number): Pt => pts[Math.max(0, Math.min(pts.length - 1, i))] ?? [0, 0];
  const line = pts.slice(1).flatMap((_, i): Pt[] => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return [0, 0.25, 0.5, 0.75].map((s): Pt => {
      const curve = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * s +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s * s * s);
      return [curve(0), curve(1)];
    });
  });
  return [...line, at(pts.length - 1)];
})();

/** Each point's share of the line's length. */
const ALONG: readonly number[] = (() => {
  let sum = 0;
  const run = SQUEEZE.map(([x, y], i) => {
    const [px, py] = SQUEEZE[i - 1] ?? [x, y];
    return (sum += Math.hypot(x - px, y - py));
  });
  return run.map((v) => v / sum);
})();

function squeezed(p: number): Pt {
  const i = Math.max(
    1,
    ALONG.findIndex((v) => v >= p),
  );
  const [a, b] = [SQUEEZE[i - 1] ?? [0, 0], SQUEEZE[i] ?? [0, 0]];
  const [from, to] = [ALONG[i - 1] ?? 0, ALONG[i] ?? 1];
  const k = to > from ? (p - from) / (to - from) : 1;
  return [mix(a[0], b[0], k), mix(a[1], b[1], k)];
}

/** Squeezed out along its line, a bead swelling at each low turn; the stack then sinks into itself. */
export function zigzag(rig: Rig): Pose {
  const [from, seconds] = [FALL, 0.42];
  const swells = [
    { at: [-93, -14] as const, turn: 2 },
    { at: [-13, -4] as const, turn: 4 },
    { at: [67, -17] as const, turn: 6 },
    // Three points a turn, four steps between them.
  ].map(({ at, turn }) => ({
    at,
    from: from + seconds * (ALONG[(1 + (turn - 1) * 3 + 1) * 4] ?? 1),
  }));
  const front = rimmed(rig, () => {
    const line = flow(SQUEEZE, 48);
    const beads = swells.map((b) => ({ ...b, ...spread(b.at, 29, 30) }));
    const hang = flow(
      [
        [-13, -4],
        [-12, 22],
        [-13, 40],
      ],
      44,
    );
    return {
      nodes: [line.node, ...beads.map((b) => b.node), hang.node],
      to: (t, rim) => {
        line.to(beat(t, from, seconds), rim);
        for (const b of beads) {
          const p = beat(t, b.from, 0.12, OUT);
          b.to(p, p, rim);
        }
        hang.to(beat(t, (swells[1]?.from ?? 0) + 0.06, 0.26, IN_OUT), rim);
      },
    };
  });
  const falling = stream(rig, 14, from + seconds + 0.03);
  const [first, last] = [SQUEEZE[0]?.[0] ?? 0, SQUEEZE.at(-1)?.[0] ?? 0];
  return (t) => {
    front(t);
    const p = beat(t, from, seconds);
    // The bottle goes straight across: the stream leans after the line it lays.
    falling(t, squeezed(p), mix(first, last, p));
    const tall = through(t, [0.4, 1.07], [0.54, 0.975], [0.64, 1]);
    for (const part of rig.parts) rig.move(part, scaled([0, 0], 1, tall));
  };
}
