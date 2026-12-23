// What a sauce's outlines cover (T73): the geometry saucePlacement.ts weighs places with. It runs over
// hundreds of places a bowl, so an outline is filled in on a grid once and looked up after that.
export type Oval = { cx: number; cy: number; rx: number; ry: number };
export const within = (o: Oval, x: number, y: number, grow = 0): boolean =>
  ((x - o.cx) / (o.rx + grow)) ** 2 + ((y - o.cy) / (o.ry + grow)) ** 2 < 1;

export type At = { x: number; y: number; scale: number };

export const every = (
  ring: readonly number[],
  at: At,
  ok: (x: number, y: number) => boolean,
): boolean => {
  for (let i = 0; i < ring.length; i += 2) {
    if (!ok(at.x + (ring[i] ?? 0) * at.scale, at.y + (ring[i + 1] ?? 0) * at.scale)) return false;
  }
  return true;
};

/** The box around an outline, as an oval in the bowl. */
export function boundsOf(ring: readonly number[], at: At): Oval {
  const xs = ring.filter((_, i) => i % 2 === 0);
  const ys = ring.filter((_, i) => i % 2 === 1);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return {
    cx: at.x + ((x0 + x1) / 2) * at.scale,
    cy: at.y + ((y0 + y1) / 2) * at.scale,
    rx: ((x1 - x0) / 2) * at.scale,
    ry: ((y1 - y0) / 2) * at.scale,
  };
}

export const share = (ring: readonly number[], at: At, others: readonly Oval[]): number => {
  let hit = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const x = at.x + (ring[i] ?? 0) * at.scale;
    const y = at.y + (ring[i + 1] ?? 0) * at.scale;
    if (others.some((o) => within(o, x, y))) hit++;
  }
  return (2 * hit) / Math.max(1, ring.length);
};

/** Points spread evenly over an oval one unit across, x then y, for measuring what covers it. */
const SPREAD = Float64Array.from(
  Array.from({ length: 64 }, (_, n) => [((n % 8) * 2 - 7) / 8, (Math.floor(n / 8) * 2 - 7) / 8])
    .filter(([x = 0, y = 0]) => x ** 2 + y ** 2 < 1)
    .flat(),
);

/** Outlines filled in on one grid, so asking what they cover is one lookup. */
export type Mask = { x: number; y: number; w: number; h: number; on: Uint8Array };
const MASK_CELL = 6;
const masks = new Map<readonly number[], Mask>();

/** The mask of a body, or of a body and the pool it runs into. Each is worked out once. */
export function maskOf(body: readonly number[], pool: readonly number[] = []): Mask {
  const key = pool.length ? pool : body;
  const known = masks.get(key);
  if (known) return known;
  const o = boundsOf([...body, ...pool], { x: 0, y: 0, scale: 1 });
  const [x, y] = [o.cx - o.rx, o.cy - o.ry];
  const w = Math.ceil((2 * o.rx) / MASK_CELL);
  const h = Math.ceil((2 * o.ry) / MASK_CELL);
  const on = new Uint8Array(w * h);
  for (const ring of [body, pool]) {
    for (let row = 0; row < h; row++) {
      const py = y + (row + 0.5) * MASK_CELL;
      const cuts: number[] = [];
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [ax, ay] = [ring[i] ?? 0, ring[i + 1] ?? 0];
        const [bx, by] = [ring[j] ?? 0, ring[j + 1] ?? 0];
        if (ay > py !== by > py) cuts.push(ax + ((bx - ax) * (py - ay)) / (by - ay));
      }
      cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c += 2) {
        const from = Math.ceil(((cuts[c] ?? 0) - x) / MASK_CELL - 0.5);
        const to = Math.floor(((cuts[c + 1] ?? 0) - x) / MASK_CELL - 0.5);
        for (let i = Math.max(0, from); i <= Math.min(w - 1, to); i++) on[row * w + i] = 1;
      }
    }
  }
  const mask = { x, y, w, h, on };
  masks.set(key, mask);
  return mask;
}

/** How much of an oval a placed mask covers, or Infinity once it is more than `most`. */
export function covered(o: Oval, m: Mask, at: At, most: number): number {
  // The oval in the mask's own cells.
  const cell = MASK_CELL * at.scale;
  const cx = (o.cx - at.x - m.x * at.scale) / cell;
  const cy = (o.cy - at.y - m.y * at.scale) / cell;
  const [rx, ry] = [o.rx / cell, o.ry / cell];
  if (cx + rx <= 0 || cx - rx >= m.w || cy + ry <= 0 || cy - ry >= m.h) return 0;
  const points = SPREAD.length / 2;
  const cap = most * points;
  let hit = 0;
  for (let n = 0; n < SPREAD.length; n += 2) {
    const x = cx + (SPREAD[n] ?? 0) * rx;
    const y = cy + (SPREAD[n + 1] ?? 0) * ry;
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
    if (m.on[(y | 0) * m.w + (x | 0)] === 1 && ++hit > cap) return Infinity;
  }
  return hit / points;
}

/** How much of an outline's area lies on an oval. */
export function lyingOn(m: Mask, at: At, o: Oval): number {
  let [all, on] = [0, 0];
  for (let j = 1; j < m.h; j += 3) {
    for (let i = 1; i < m.w; i += 3) {
      if (!m.on[j * m.w + i]) continue;
      all++;
      const x = at.x + (m.x + (i + 0.5) * MASK_CELL) * at.scale;
      const y = at.y + (m.y + (j + 0.5) * MASK_CELL) * at.scale;
      if (within(o, x, y)) on++;
    }
  }
  return on / Math.max(1, all);
}
