// Draws the sauces' outlines (T73; study: docs/superpowers/specs/2026-12-22-sauce-research.md) and
// writes src/art/sauceShapes.ts. Run `node scripts/art/sauce-shapes.mjs`; `--stdout` prints the file
// instead of writing it.
//
// A shape is a distance field of round strokes and ovals: negative inside, melted together where they
// meet. Contours of that field, and of copies of it moved toward the light, give each tone its own
// outline, so nothing at run time needs a filter, a mask or this code.
//
// Coordinates are bowl units for a topping 350 wide, from the point it rests on: up is negative.
import { writeFileSync } from "node:fs";

/** @typedef {(x: number, y: number) => number} Field */
/** @typedef {[number, number]} Pt */
/** @typedef {{ x0: number, y0: number, x1: number, y1: number }} Area */

// --- fields

/**
 * A round line through `pts` (x, y, half width), its width changing smoothly along it.
 * @param {...[number, number, number]} pts
 * @returns {Field}
 */
function stroke(...pts) {
  const at = (/** @type {number} */ i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  const line = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 14; k++) {
      const t = k / 14;
      line.push(
        [0, 1, 2].map(
          (j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ),
      );
    }
  }
  line.push(pts[pts.length - 1]);
  return (x, y) => {
    let least = Infinity;
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay, ar] = line[i];
      const [bx, by, br] = line[i + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-6)),
      );
      const d = Math.hypot(x - ax - t * dx, y - ay - t * dy) - (ar + (br - ar) * t);
      if (d < least) least = d;
    }
    return least;
  };
}

/**
 * An oval, its edge scalloped by `wobble`.
 * @returns {Field}
 */
function oval(
  /** @type {number} */ cx,
  /** @type {number} */ cy,
  /** @type {number} */ rx,
  /** @type {number} */ ry,
  wobble = 0,
  phase = 0,
) {
  return (x, y) => {
    const a = Math.atan2((y - cy) / ry, (x - cx) / rx);
    const k = 1 + wobble * (Math.sin(a * 5 + phase) * 0.6 + Math.sin(a * 8 + phase * 2) * 0.4);
    return (Math.hypot((x - cx) / (rx * k), (y - cy) / (ry * k)) - 1) * Math.min(rx, ry);
  };
}

/**
 * Melts fields together over a distance of `k`.
 * @param {number} k
 * @param {...Field} fields
 * @returns {Field}
 */
const join =
  (k, ...fields) =>
  (x, y) =>
    fields.reduce((m, f) => {
      const d = f(x, y);
      const h = Math.max(k - Math.abs(m - d), 0) / k;
      return Math.min(m, d) - h * h * k * 0.25;
    }, 1e4);

/** Only the part of a field where `inside` is negative. @returns {Field} */
const cut = (/** @type {Field} */ f, /** @type {Field} */ inside) => (x, y) =>
  Math.max(f(x, y), inside(x, y));

// --- contours

const STEP = 2;
/** The canvas the shapes are drawn on, with room for every tone. */
const AREA = { x0: 380, y0: 210, x1: 900, y1: 660 };

/**
 * The same field read from a grid, so its many tones do not each measure every stroke again.
 * @param {Field} f
 * @returns {Field}
 */
function bake(f) {
  const x0 = AREA.x0 - 40;
  const y0 = AREA.y0 - 40;
  const nx = (AREA.x1 - AREA.x0 + 80) / STEP + 1;
  const ny = (AREA.y1 - AREA.y0 + 80) / STEP + 1;
  const v = Float64Array.from({ length: nx * ny }, (_, i) =>
    f(x0 + (i % nx) * STEP, y0 + Math.floor(i / nx) * STEP),
  );
  return (x, y) => {
    const u = Math.max(0, Math.min(nx - 1.001, (x - x0) / STEP));
    const w = Math.max(0, Math.min(ny - 1.001, (y - y0) / STEP));
    const i = Math.floor(u);
    const at = Math.floor(w) * nx + i;
    const [p, q] = [u - i, w - Math.floor(w)];
    return (
      (v[at] * (1 - p) + v[at + 1] * p) * (1 - q) + (v[at + nx] * (1 - p) + v[at + nx + 1] * p) * q
    );
  };
}

/**
 * The closed outlines where `f` is negative, by marching squares.
 * @param {Field} f
 * @param {Area} area
 * @returns {Pt[][]}
 */
function outlines(f, { x0, y0, x1, y1 }) {
  const nx = Math.ceil((x1 - x0) / STEP) + 1;
  const ny = Math.ceil((y1 - y0) / STEP) + 1;
  const v = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const d = f(x0 + i * STEP, y0 + j * STEP);
      // Never exactly on a grid point, where two crossings would fall together.
      v[j * nx + i] = Math.abs(d) < 0.02 ? 0.02 : d;
    }
  /** @type {Map<string, [Pt, Pt][]>} */
  const from = new Map();
  const key = (/** @type {Pt} */ p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
  // Per corner pattern (top left, top right, bottom right, bottom left): which edges a line joins.
  /** @type {Record<number, [number, number][]>} */
  const JOINS = {
    1: [[3, 0]],
    2: [[0, 1]],
    3: [[3, 1]],
    4: [[1, 2]],
    5: [
      [3, 0],
      [1, 2],
    ],
    6: [[0, 2]],
    7: [[3, 2]],
    8: [[2, 3]],
    9: [[2, 0]],
    10: [
      [0, 1],
      [2, 3],
    ],
    11: [[2, 1]],
    12: [[1, 3]],
    13: [[1, 0]],
    14: [[0, 3]],
  };
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const c = [v[j * nx + i], v[j * nx + i + 1], v[(j + 1) * nx + i + 1], v[(j + 1) * nx + i]];
      const kind = c.reduce((s, d, n) => s | (d < 0 ? 1 << n : 0), 0);
      if (kind === 0 || kind === 15) continue;
      const x = x0 + i * STEP;
      const y = y0 + j * STEP;
      const t = (/** @type {number} */ p, /** @type {number} */ q) => c[p] / (c[p] - c[q]);
      /** @type {Pt[]} */
      const edge = [
        [x + STEP * t(0, 1), y],
        [x + STEP, y + STEP * t(1, 2)],
        [x + STEP * (1 - t(2, 3)), y + STEP],
        [x, y + STEP * (1 - t(3, 0))],
      ];
      for (const [p, q] of JOINS[kind]) {
        const k = key(edge[p]);
        from.set(k, [...(from.get(k) ?? []), [edge[p], edge[q]]]);
      }
    }
  const loops = [];
  while (from.size) {
    let k = /** @type {string} */ (from.keys().next().value);
    const loop = [];
    for (let list = from.get(k); list; list = from.get(k)) {
      const [p, q] = /** @type {[Pt, Pt]} */ (list.pop());
      if (!list.length) from.delete(k);
      loop.push(p);
      k = key(q);
    }
    // Specks too small to read.
    if (loop.length > 12) loops.push(loop);
  }
  return loops;
}

// --- curve fitting: few cubic curves instead of hundreds of points

const sub = (/** @type {Pt} */ a, /** @type {Pt} */ b) =>
  /** @type {Pt} */ ([a[0] - b[0], a[1] - b[1]]);
const add = (/** @type {Pt} */ a, /** @type {Pt} */ b, k = 1) =>
  /** @type {Pt} */ ([a[0] + b[0] * k, a[1] + b[1] * k]);
const dot = (/** @type {Pt} */ a, /** @type {Pt} */ b) => a[0] * b[0] + a[1] * b[1];
const unit = (/** @type {Pt} */ a) => {
  const l = Math.hypot(...a) || 1;
  return /** @type {Pt} */ ([a[0] / l, a[1] / l]);
};
const bezier = (/** @type {Pt[]} */ [a, b, c, d], /** @type {number} */ t) => {
  const s = 1 - t;
  const w = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return /** @type {Pt} */ (
    [0, 1].map((k) => w[0] * a[k] + w[1] * b[k] + w[2] * c[k] + w[3] * d[k])
  );
};

/**
 * Cubic curves through `pts` within `tolerance`, leaving along `t1` and arriving against `t2`: least
 * squares for the two handles, split at the worst point until it fits.
 * @param {Pt[]} pts
 * @param {Pt} t1
 * @param {Pt} t2
 * @param {number} tolerance
 * @returns {Pt[][]}
 */
function fit(pts, t1, t2, tolerance) {
  const first = pts[0];
  const last = pts[pts.length - 1];
  const chord = Math.hypot(...sub(last, first)) / 3;
  if (pts.length < 3) return [[first, add(first, t1, chord), add(last, t2, chord), last]];
  const along = [0];
  for (let i = 1; i < pts.length; i++)
    along.push(along[i - 1] + Math.hypot(...sub(pts[i], pts[i - 1])));
  let u = along.map((l) => l / along[along.length - 1]);
  let worst = 0;
  for (let round = 0; round < 5; round++) {
    let [c00, c01, c11, x0, x1] = [0, 0, 0, 0, 0];
    pts.forEach((p, i) => {
      const t = u[i];
      const s = 1 - t;
      const a1 = /** @type {Pt} */ (t1.map((v) => v * 3 * s * s * t));
      const a2 = /** @type {Pt} */ (t2.map((v) => v * 3 * s * t * t));
      const rest = sub(p, bezier([first, first, last, last], t));
      c00 += dot(a1, a1);
      c01 += dot(a1, a2);
      c11 += dot(a2, a2);
      x0 += dot(a1, rest);
      x1 += dot(a2, rest);
    });
    const det = c00 * c11 - c01 * c01;
    let l1 = det ? (x0 * c11 - x1 * c01) / det : 0;
    let l2 = det ? (c00 * x1 - c01 * x0) / det : 0;
    if (l1 < 0.01 * chord || l2 < 0.01 * chord) l1 = l2 = chord;
    const curve = [first, add(first, t1, l1), add(last, t2, l2), last];
    let most = 0;
    worst = pts.length >> 1;
    pts.forEach((p, i) => {
      const d = Math.hypot(...sub(bezier(curve, u[i]), p));
      if (d > most) [most, worst] = [d, i];
    });
    if (most < tolerance) return [curve];
    if (most > tolerance * 6) break;
    u = u.map((t, i) => {
      const s = 1 - t;
      const d = sub(bezier(curve, t), pts[i]);
      const v = /** @type {Pt} */ (
        [0, 1].map(
          (k) =>
            3 *
            (s * s * (curve[1][k] - curve[0][k]) +
              2 * s * t * (curve[2][k] - curve[1][k]) +
              t * t * (curve[3][k] - curve[2][k])),
        )
      );
      return Math.max(0, Math.min(1, t - dot(d, v) / (dot(v, v) || 1)));
    });
  }
  worst = Math.max(1, Math.min(pts.length - 2, worst));
  const mid = unit(sub(pts[Math.max(0, worst - 2)], pts[Math.min(pts.length - 1, worst + 2)]));
  return [
    ...fit(pts.slice(0, worst + 1), t1, mid, tolerance),
    ...fit(pts.slice(worst), /** @type {Pt} */ (mid.map((v) => -v)), t2, tolerance),
  ];
}

/** Within this many units of the true contour: well under a pixel on the largest bowl drawn. */
const TOLERANCE = 0.55;

/** One closed outline as a path, in tenths, relative to its own start. */
function loopPath(/** @type {Pt[]} */ loop) {
  const n = loop.length;
  const at = (/** @type {number} */ i) => loop[((i % n) + n) % n];
  // Real corners stay sharp: where the direction turns more than 50 degrees within a few points.
  const turn = loop.map((p, i) => dot(unit(sub(p, at(i - 3))), unit(sub(at(i + 3), p))));
  const corners = turn.flatMap((c, i) => {
    if (c > 0.64) return [];
    for (let k = -4; k <= 4; k++) if (k && turn[(i + k + n) % n] < c) return [];
    return [i];
  });
  const stops = corners.length ? corners : [0];
  const curves = stops.flatMap((a, i) => {
    const b = i + 1 < stops.length ? stops[i + 1] : stops[0] + n;
    const run = Array.from({ length: b - a + 1 }, (_, k) => at(a + k));
    if (run.length < 2) return [];
    const smooth = corners.length === 0;
    const t1 = smooth
      ? unit(sub(at(1), at(-1)))
      : unit(sub(run[Math.min(2, run.length - 1)], run[0]));
    const t2 = smooth
      ? /** @type {Pt} */ (t1.map((v) => -v))
      : unit(sub(run[Math.max(0, run.length - 3)], run[run.length - 1]));
    return fit(run, t1, t2, TOLERANCE);
  });
  const tenth = (/** @type {number} */ v) => Math.round(v * 10);
  let [x, y] = curves[0][0].map(tenth);
  let d = `M${numbers([x, y])}`;
  for (const [, b, c, e] of curves) {
    const to = [b, c, e].flatMap((p) => [tenth(p[0]) - x, tenth(p[1]) - y]);
    d += `c${numbers(to)}`;
    x += to[4];
    y += to[5];
  }
  return `${d}z`;
}

/** Numbers given in tenths, as short as a path allows. */
function numbers(/** @type {number[]} */ tenths) {
  return tenths
    .map((v) => String(v / 10).replace(/^(-?)0\./, "$1."))
    .reduce(
      (s, t) =>
        s === "" || t.startsWith("-") || (t.startsWith(".") && /\.\d*$/.test(s))
          ? s + t
          : `${s} ${t}`,
      "",
    );
}

const path = (/** @type {Field} */ f, /** @type {Area} */ area) =>
  outlines(f, area).map(loopPath).join("");

/** Glints: small tilted ovals, `[cx, cy, rx, ry, degrees]`, as one path. */
function glints(/** @type {number[][]} */ list) {
  return list
    .map(([cx, cy, rx, ry, turn]) => {
      const a = (turn * Math.PI) / 180;
      const [dx, dy] = [rx * Math.cos(a), rx * Math.sin(a)].map((v) => Math.round(v * 10));
      const arc = `a${rx} ${ry} ${turn} 0 1 `;
      const start = numbers([Math.round(cx * 10) - dx, Math.round(cy * 10) - dy]);
      return `M${start}${arc}${numbers([2 * dx, 2 * dy])}${arc}${numbers([-2 * dx, -2 * dy])}z`;
    })
    .join("");
}

// --- tones: the light comes from the upper left

const moved = (/** @type {Field} */ f, /** @type {number} */ x, /** @type {number} */ y) =>
  /** @type {Field} */ ((px, py) => f(px + x, py + y));
const grown = (/** @type {Field} */ f, /** @type {number} */ by) =>
  /** @type {Field} */ ((x, y) => f(x, y) - by);
const both = (/** @type {Field[]} */ ...f) =>
  /** @type {Field} */ ((x, y) => Math.max(...f.map((g) => g(x, y))));
const outside = (/** @type {Field} */ f) => /** @type {Field} */ ((x, y) => -f(x, y));

/**
 * A sauce nobody can see through: its line, the lip that shows its height, the body, and the plane
 * that faces the light. Its shadow is the lip again, moved.
 * @returns {Record<string, Field>}
 */
function thick(/** @type {Field} */ f, { lip = 13, line = 4, glow = 6 } = {}) {
  const [u, v] = [0.45 * lip, 0.89 * lip];
  return {
    line: grown(f, line),
    lip: f,
    body: both(grown(f, -0.5), grown(moved(f, u, v), -1)),
    light: both(
      grown(f, -glow * 0.75),
      grown(outside(moved(f, -glow * 0.62, -glow * 0.8)), glow * 0.35),
      grown(moved(f, u * 1.5, v * 1.5), -2),
    ),
  };
}

/** What a clear, slow sauce (honey) adds: deep where it is thick, and glowing along the far edge. */
function clear(/** @type {Field} */ f) {
  return {
    deep: grown(moved(f, -5, -7), -13),
    glow: both(grown(f, -4), grown(outside(moved(f, 6, 9)), 3), grown(moved(f, -2, -2), -4)),
  };
}

/** A watery one: a film with a dark rim, darker where it is deep, and a bright line on the far rim. */
function thin(/** @type {Field} */ f, { stain = 0, rim = true } = {}) {
  return {
    ...(stain ? { stain: grown(f, stain) } : {}),
    line: f,
    film: grown(f, -2.2),
    body: both(grown(f, -7), grown(moved(f, 3, 5), -7)),
    deep: grown(moved(f, 5, 7), -17),
    ...(rim ? { glow: both(grown(f, -4), grown(outside(moved(f, 4, 6)), 4)) } : {}),
  };
}

// --- the sauces, drawn on the study's canvas around a topping resting at (675, 452)

const FOOT = [675, 452];
/** The middle of a pool that lies on the rice by itself. */
const ON_RICE = [650, 440];

/** Moves a study field, or study glints, to the local frame. */
const local = (/** @type {Field} */ f, [ox, oy] = FOOT) => moved(f, ox, oy);
const localGlints = (/** @type {number[][]} */ list, [ox, oy] = FOOT) =>
  glints(list.map(([x, y, ...rest]) => [x - ox, y - oy, ...rest]));

/**
 * How far above its window's top a tone starts. Each edge is softened on its own, so two in one pixel row
 * both show, as a line across the sauce. A tone therefore starts a pixel or more above the darker ones it
 * covers, up where the piece before has the same tone: a pixel is 14 units in a 72 px bowl, and up to 22
 * in a sauce drawn at its smallest.
 */
const RISE = new Map([
  ["line", -8],
  ["lip", -3],
  ["body", 15],
  ["deep", 37],
]);

function piece(
  /** @type {string} */ part,
  /** @type {Record<string, Field>} */ tones,
  /** @type {((rise: number) => Field) | null} */ window = null,
  origin = FOOT,
) {
  const area = {
    x0: AREA.x0 - origin[0],
    y0: AREA.y0 - origin[1],
    x1: AREA.x1 - origin[0],
    y1: AREA.y1 - origin[1],
  };
  /** @type {Record<string, string>} */
  const out = {};
  for (const [tone, f] of Object.entries(tones)) {
    const d = path(local(window ? cut(f, window(RISE.get(tone) ?? 0)) : f, origin), area);
    if (d) out[tone] = d;
  }
  return { part, tones: out };
}

const shine = (/** @type {number[][]} */ list, origin = FOOT) => ({
  part: "highlight",
  tones: { shine: localGlints(list, origin) },
});

/** The silhouette as a coarse ring of points, for placing the sauce: `[x, y, x, y, ...]`. */
function ring(/** @type {Field} */ f, origin = FOOT) {
  const area = { x0: -400, y0: -300, x1: 400, y1: 300 };
  return outlines(local(f, origin), area).flatMap((loop) =>
    loop.filter((_, i) => i % 9 === 0).flatMap((p) => p.map(Math.round)),
  );
}

// Thick and squeezed: one round line, back and forth, with a bead hanging off the last turn.
function zigzag() {
  const turns = [
    [508, 418],
    [546, 300],
    [582, 430],
    [622, 284],
    [662, 440],
    [700, 288],
    [742, 428],
    [776, 318],
    [806, 392],
  ];
  const r = 17;
  const line = stroke(
    ...turns.flatMap(([x, y], i) => {
      if (i === 0) return [[x, y, r * 0.8]];
      if (i === turns.length - 1) return [[x, y, r * 0.55]];
      const side = y + (i % 2 ? 5 : -5);
      return [
        [x - 9, side, r],
        [x, y, r * 1.12],
        [x + 9, side, r],
      ];
    }),
  );
  const f = bake(
    join(
      9,
      line,
      oval(582, 436, 22, 20),
      oval(662, 446, 23, 21),
      oval(742, 433, 21, 19),
      stroke([662, 446, 13], [663, 474, 11], [662, 488, 13]),
    ),
  );
  return {
    rings: { body: ring(f) },
    pieces: {
      body: piece("body", thick(f, { lip: 15, glow: 7 })),
      shine: shine([
        [546, 286, 9, 3.6, -14],
        [622, 270, 10, 3.8, -12],
        [700, 274, 9, 3.6, -12],
        [570, 392, 3.4, 13, -18],
        [648, 396, 3.4, 14, -18],
        [729, 390, 3.4, 12, -18],
        [526, 346, 3, 11, 18],
        [602, 344, 3, 13, 16],
        [682, 344, 3, 13, 16],
        [776, 306, 7, 3, -10],
        [658, 484, 3, 6, 0],
      ]),
    },
  };
}

// Thick and spooned: three soft layers and a curled peak. Its own foot is the origin.
function mound() {
  const foot = [560, 540];
  const base = bake(
    join(26, oval(560, 512, 142, 46, 0.03, 1), oval(450, 522, 50, 24), oval(660, 518, 56, 26)),
  );
  const middle = bake(join(20, oval(560, 484, 98, 42), oval(600, 496, 60, 26)));
  const top = bake(
    join(
      14,
      oval(556, 456, 58, 28),
      stroke([575, 450, 22], [588, 424, 15], [572, 402, 9], [548, 398, 4]),
    ),
  );
  return {
    rings: { body: ring((x, y) => Math.min(base(x, y), middle(x, y), top(x, y)), foot) },
    pieces: {
      base: piece("body", thick(base, { lip: 15 }), null, foot),
      middle: piece("body", thick(middle, { lip: 13 }), null, foot),
      top: piece("body", thick(top, { lip: 12 }), null, foot),
      shine: shine(
        [
          [470, 506, 18, 4.5, -6],
          [505, 470, 15, 4, -22],
          [525, 446, 11, 3.5, -20],
          [583, 420, 3, 8, -14],
        ],
        foot,
      ),
    },
  };
}

// Medium: a blanket over the brow, heavy drips, and one stream into a rounded pool. The body, the
// drips and the pool are windows onto one melted shape, painted over each other, so they join without
// a seam and can still move apart. Each window overlaps the one before it by a few units.
const HEM = 352;
const OVERLAP = 14;

function drape() {
  const brow = join(
    26,
    stroke(
      [540, 392, 14],
      [566, 338, 26],
      [620, 306, 30],
      [690, 300, 31],
      [752, 322, 27],
      [792, 368, 18],
    ),
    oval(660, 330, 120, 40, 0.05, 2),
  );
  const drip = (
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ l,
    /** @type {number} */ w,
    bead = 1.3,
  ) =>
    join(
      12,
      stroke(
        [x - 3, y - 26, w + 7],
        [x, y + l * 0.35, w + 1],
        [x + 1, y + l * 0.7, w * 0.86],
        [x, y + l, w],
      ),
      oval(x, y + l + 2, w * bead, w * bead * 1.1),
    );
  const hung = join(
    26,
    brow,
    // Barely melted into each other, or the gaps between them close to dark holes.
    join(
      8,
      drip(556, 386, 40, 12),
      drip(606, 370, 60, 17, 1.1),
      drip(662, 372, 36, 12),
      drip(708, 368, 66, 14),
      drip(764, 366, 34, 10),
    ),
  );
  const left = join(
    26,
    hung,
    oval(610, 545, 122, 38, 0.05, 0.9),
    oval(704, 528, 52, 22),
    stroke([606, 430, 18], [606, 470, 18], [606, 540, 30]),
  );
  const right = join(
    26,
    hung,
    oval(752, 540, 112, 36, 0.05, 2.1),
    oval(664, 526, 44, 19),
    stroke([709, 424, 16], [712, 470, 17], [716, 534, 28]),
  );
  return { brow: bake(brow), hung: bake(hung), left: bake(left), right: bake(right) };
}

const BROW_SHINE = [
  [620, 290, 30, 4.6, -7],
  [668, 283, 8, 3.6, 0],
  [565, 350, 3.6, 11, 34],
  [752, 318, 14, 3.4, 26],
  [597, 406, 3.4, 15, 2],
  [702, 408, 3, 12, 2],
  [655, 394, 2.8, 7, 2],
  [556, 414, 2.8, 6, 2],
];

function draped() {
  // Creamy and clear sauces share every outline; each paints only its own tones.
  const tones = (/** @type {Field} */ f) => ({
    ...thick(f, { lip: 11, line: 3.4, glow: 7 }),
    ...clear(f),
  });
  const { brow, hung, left, right } = drape();
  const puddle = bake(
    join(
      30,
      oval(640, 440, 176, 62, 0.05, 0.9),
      oval(770, 420, 84, 38, 0.03, 2),
      oval(530, 462, 70, 32),
    ),
  );
  // Whole above the hem, and only the brow below it, where the drips cover it. Each tone switches where
  // it is painted, not where it looks: a tone read a lip's height down would meet the brow too early and
  // leave a dark hairline above the hem.
  const [above, below] = [tones(hung), tones(brow)];
  const body = Object.fromEntries(
    Object.entries(above).map(([tone, f]) => [
      tone,
      /** @type {Field} */ ((x, y) => (y < HEM + OVERLAP ? f(x, y) : below[tone](x, y))),
    ]),
  );
  const belowHem = (/** @type {number} */ rise) => /** @type {Field} */ ((_x, y) => HEM - rise - y);
  // The stream's neck, and everything under the drips. Only the middle of the neck, `core`, rises: beside
  // it are the gaps between the drips, where a raised edge would cut across their rims. Its sides are staggered like its top.
  const under =
    (
      /** @type {number} */ x0,
      /** @type {number} */ x1,
      /** @type {number} */ y0,
      /** @type {number[]} */ core,
    ) =>
    (/** @type {number} */ rise) =>
      /** @type {Field} */ (
        (x, y) =>
          Math.min(
            Math.max(x0 - x, x - x1, y0 - Math.min(rise, 0) - y),
            Math.max(core[0] - rise / 6 - x, x - core[1] - rise / 6, y0 - rise - y),
            492 - y,
          )
      );
  return {
    rings: {
      body: ring(hung),
      left: ring(cut(left, (_x, y) => 450 - y)),
      right: ring(cut(right, (_x, y) => 450 - y)),
      puddle: ring(puddle, ON_RICE),
    },
    pieces: {
      body: piece("body", {
        ...body,
        // The lights lie over the drips, so the body's own stop where those take over.
        light: cut(above.light, (_x, y) => y - HEM + 14),
        glow: cut(above.glow, (_x, y) => y - HEM),
      }),
      drips: piece("drips", above, belowHem),
      shine: shine(BROW_SHINE),
      left: piece("pool", tones(left), under(570, 644, 386, [594, 614])),
      leftShine: shine([
        [545, 532, 22, 4, -20],
        [584, 518, 7, 3, -10],
        [700, 518, 13, 3, -6],
        [597, 458, 3, 13, 1],
      ]),
      right: piece("pool", tones(right), under(684, 738, 384, [697, 717])),
      rightShine: shine([
        [690, 527, 20, 3.8, -16],
        [726, 512, 7, 2.8, -8],
        [812, 520, 13, 3, 8],
        [704, 460, 2.8, 12, 1],
      ]),
      puddle: piece("pool", tones(puddle), null, ON_RICE),
      puddleShine: shine(
        [
          [548, 416, 34, 5.4, -20],
          [604, 397, 10, 4, -8],
          [770, 399, 20, 4, 4],
          [500, 452, 5, 8, 30],
        ],
        ON_RICE,
      ),
    },
  };
}

// Thin: a film over the brow with narrow runs, and a flat pool that soaks into the rice.
/** The thin pool when it runs to the right: smaller and shifted, both long runs still ending in it. */
const TO_RIGHT = { x: 24, y: 18, scale: 0.76 };

function wet() {
  const run = (/** @type {number[][]} */ pts, /** @type {number} */ w, bead = 1.45) => {
    const [x, y] = pts[pts.length - 1];
    return join(
      7,
      stroke(...pts.map(([px, py], i) => [px, py, i === 0 ? w * 2.1 : w])),
      oval(x, y, w * bead, w * bead * 1.2),
    );
  };
  const film = [oval(650, 322, 104, 30, 0.1, 1.2), oval(728, 340, 56, 24, 0.1)];
  const shorts = [
    run(
      [
        [584, 336],
        [572, 378],
        [574, 412],
      ],
      6,
    ),
    run(
      [
        [682, 350],
        [688, 398],
        [685, 424],
      ],
      6,
    ),
  ];
  const coat = bake(
    join(
      22,
      ...film,
      ...shorts,
      run(
        [
          [632, 344],
          [626, 390],
          [629, 434],
        ],
        8,
      ),
      run(
        [
          [742, 356],
          [752, 392],
          [749, 420],
        ],
        7,
      ),
    ),
  );
  const poured = bake(
    join(
      22,
      ...film,
      ...shorts,
      run(
        [
          [632, 344],
          [626, 400],
          [630, 452],
          [628, 512],
        ],
        8.5,
      ),
      run(
        [
          [742, 356],
          [752, 402],
          [750, 440],
          [746, 508],
        ],
        7,
      ),
    ),
  );
  const pool = bake(
    join(
      20,
      oval(660, 546, 142, 42, 0.08, 0.4),
      oval(560, 512, 52, 18, 0.1, 1),
      oval(764, 512, 42, 18, 0.08),
    ),
  );
  const puddle = bake(
    join(
      20,
      oval(640, 440, 180, 60, 0.08, 0.4),
      oval(506, 408, 62, 22, 0.1, 1),
      oval(774, 404, 60, 24, 0.08),
      oval(792, 472, 44, 18, 0.1, 2),
    ),
  );
  return {
    rings: {
      body: ring(coat),
      left: ring(pool),
      right: ring(pool).map((v, i) =>
        Math.round(v * TO_RIGHT.scale + (i % 2 ? TO_RIGHT.y : TO_RIGHT.x)),
      ),
      puddle: ring(puddle, ON_RICE),
    },
    toRight: TO_RIGHT,
    pieces: {
      body: piece("body", thin(coat)),
      poured: piece("body", thin(poured)),
      drips: piece("drips", thin(oval(688, 443, 5.5, 8), { rim: false })),
      shine: shine([
        [604, 304, 22, 3.4, -10],
        [646, 298, 7, 2.8, 0],
        [728, 326, 12, 2.8, 10],
        [571, 398, 1.8, 6, 0],
        [624, 414, 2, 10, 0],
        [748, 404, 1.8, 7, 0],
        [688, 439, 1.6, 2.6, 0],
      ]),
      left: piece("pool", thin(pool, { stain: 13 })),
      leftShine: shine([
        [575, 524, 24, 3.6, -14],
        [612, 514, 7, 2.8, 0],
        [520, 504, 10, 2.4, -8],
      ]),
      puddle: piece("pool", thin(puddle, { stain: 13 }), null, ON_RICE),
      puddleShine: shine(
        [
          [536, 414, 30, 4.4, -14],
          [586, 398, 9, 3.2, -4],
          [478, 402, 12, 2.8, -10],
          [772, 396, 16, 3, 0],
        ],
        ON_RICE,
      ),
    },
  };
}

const LOOKS = {
  zigzag: zigzag(),
  mound: mound(),
  draped: draped(),
  wet: wet(),
};

const file = `// Generated by scripts/art/sauce-shapes.mjs: run it instead of editing this file.
// prettier-ignore
export const SAUCE_SHAPES = ${JSON.stringify(LOOKS)} as const;
`;

if (process.argv.includes("--stdout")) process.stdout.write(file);
else {
  const out = new URL("../../src/art/sauceShapes.ts", import.meta.url);
  writeFileSync(out, file);
  console.log(`sauce shapes: ${(file.length / 1024).toFixed(1)} KB`);
}
