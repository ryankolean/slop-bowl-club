// Sauce drawing (spec, Animation choreography > Sauce; F04 layer 6): the one vector layer, since its
// color is a live mix. Sauce 1 drizzles on one diagonal, sauce 2 on the opposite one; a dollop
// pools in the center. Drawn glossy so it sits next to photos: a darker edge stroke, the colored
// stroke, and a thin offset highlight (white, 40%); a dollop gets a radial highlight instead.
// Strokes have round caps and joins, since DrawSVG (T25) only animates strokes.
import { mulberry32, seedFrom } from "../lib/rng.ts";
import { COLOR } from "../styles/tokens.ts";
import { BOWL } from "./types.ts";

export type SauceStyle = "drizzle" | "dollop";

const f = (n: number): string => String(Math.round(n * 100) / 100);

// Diagonal half-length and wave, in viewBox units: the drizzle stays inside the floor.
const DRIZZLE = { half: 310, amp: 26, waves: 3.5, points: 36 } as const;
export const SAUCE_STROKE = { edge: 26, color: 19, highlight: 5 } as const;
const HIGHLIGHT_SHIFT = { x: -4, y: -5 } as const;
const DOLLOP_R = 82;

/** A wavy line through the center: sauce 0 runs top-left to bottom-right, sauce 1 the other way. */
export function drizzlePath(index: number): string {
  const angle = index % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const pts: string[] = [];
  for (let i = 0; i <= DRIZZLE.points; i++) {
    const t = i / DRIZZLE.points;
    const along = -DRIZZLE.half + 2 * DRIZZLE.half * t;
    // Tapers to the ends so the line starts and stops inside the bowl.
    const wave = DRIZZLE.amp * Math.sin(t * DRIZZLE.waves * 2 * Math.PI) * Math.sin(t * Math.PI);
    const x = BOWL.cx + along * ux - wave * uy;
    const y = BOWL.cy + along * uy + wave * ux;
    pts.push(`${i === 0 ? "M" : "L"}${f(x)} ${f(y)}`);
  }
  return pts.join("");
}

/** Where a dollop pools: the center, nudged aside when the other sauce already pools there. */
export function dollopCenter(index: number, bothDollops: boolean): { x: number; y: number } {
  if (!bothDollops) return { x: BOWL.cx, y: BOWL.cy };
  const shift = index === 0 ? -55 : 55;
  return { x: BOWL.cx + shift, y: BOWL.cy + shift * 0.6 };
}

/** A soft, seeded blob: a circle with gentle lobes, smoothed through its edge midpoints. */
export function dollopPath(index: number, bothDollops: boolean): string {
  const c = dollopCenter(index, bothDollops);
  const rnd = mulberry32(seedFrom("dollop", String(index)));
  const n = 9;
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i / n) * 2 * Math.PI;
    const r = DOLLOP_R * (0.86 + rnd() * 0.28);
    return { x: c.x + r * Math.sin(t), y: c.y - r * Math.cos(t) };
  });
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const first = pts[0] ?? c;
  const last = pts[n - 1] ?? c;
  const start = mid(last, first);
  let d = `M${f(start.x)} ${f(start.y)}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i] ?? c;
    const m = mid(p, pts[(i + 1) % n] ?? c);
    d += `Q${f(p.x)} ${f(p.y)} ${f(m.x)} ${f(m.y)}`;
  }
  return `${d}Z`;
}

/** The edge stroke's color: the mix darkened, so the sauce reads as a raised, glossy line. */
export function sauceEdge(hex: string, k = 0.72): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m?.[1]) return hex;
  const v = parseInt(m[1], 16);
  const ch = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => Math.round(c * k));
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** Shared radial highlight for dollops. Goes inside `<defs>`. */
export function DollopGloss({ id }: { id: string }) {
  return (
    <radialGradient id={id} cx="0.38" cy="0.32" r="0.55">
      <stop offset="0" stopColor={COLOR.card} stopOpacity={0.55} />
      <stop offset="1" stopColor={COLOR.card} stopOpacity={0} />
    </radialGradient>
  );
}

/**
 * The strokes of one sauce, inside its `sauce-<n>` layer. `hit` is a wide transparent stroke so the
 * line is easy to tap. Parts are tagged `data-part` for the entrances (T25) and tests.
 */
export function SauceStrokes(p: {
  index: number;
  style: SauceStyle;
  color: string;
  bothDollops: boolean;
  glossId: string;
}) {
  const edge = sauceEdge(p.color);
  if (p.style === "dollop") {
    const d = dollopPath(p.index, p.bothDollops);
    const c = dollopCenter(p.index, p.bothDollops);
    return (
      <>
        <path
          d={d}
          fill={edge}
          stroke={edge}
          strokeWidth={8}
          strokeLinejoin="round"
          data-part="edge"
        />
        <path d={d} fill={p.color} data-part="color" />
        <ellipse
          cx={f(c.x - 14)}
          cy={f(c.y - 18)}
          rx={f(DOLLOP_R * 0.6)}
          ry={f(DOLLOP_R * 0.45)}
          fill={`url(#${p.glossId})`}
          pointerEvents="none"
          data-part="highlight"
        />
      </>
    );
  }
  const d = drizzlePath(p.index);
  return (
    <>
      <path
        d={d}
        fill="none"
        stroke="transparent"
        strokeWidth={70}
        strokeLinecap="round"
        data-part="hit"
      />
      <path
        d={d}
        fill="none"
        stroke={edge}
        strokeWidth={SAUCE_STROKE.edge}
        strokeLinecap="round"
        strokeLinejoin="round"
        data-part="edge"
      />
      <path
        d={d}
        fill="none"
        stroke={p.color}
        strokeWidth={SAUCE_STROKE.color}
        strokeLinecap="round"
        strokeLinejoin="round"
        data-part="color"
      />
      <path
        d={d}
        fill="none"
        stroke={COLOR.card}
        strokeOpacity={0.4}
        strokeWidth={SAUCE_STROKE.highlight}
        strokeLinecap="round"
        strokeLinejoin="round"
        transform={`translate(${f(HIGHLIGHT_SHIFT.x)} ${f(HIGHLIGHT_SHIFT.y)})`}
        pointerEvents="none"
        data-part="highlight"
      />
    </>
  );
}
