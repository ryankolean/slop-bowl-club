// Sauce drawing (spec, Animation choreography > Sauce; F04 layer 6): the one vector layer, since its
// color is a live mix. Sauce 1 drizzles on one diagonal, sauce 2 on the opposite one; a dollop
// pools in the center. Drawn glossy so it sits next to photos: a darker edge stroke, the colored
// stroke, and a thin offset highlight (white, 40%); a dollop gets a radial highlight instead.
// Strokes have round caps and joins, since DrawSVG (T25) only animates strokes.
import { COLOR } from "../styles/tokens.ts";
import {
  DOLLOP_R,
  HIGHLIGHT_SHIFT,
  SAUCE_STROKE,
  dollopCenter,
  dollopPath,
  drizzlePath,
  fmt as f,
  sauceEdge,
} from "./geometry.ts";

export type SauceStyle = "drizzle" | "dollop";

// The pure sauce geometry lives in geometry.ts so the export render (T35) can use it without JSX.
export { SAUCE_STROKE, dollopCenter, dollopPath, drizzlePath, sauceEdge } from "./geometry.ts";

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
