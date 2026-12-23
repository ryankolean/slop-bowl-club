// Sauce drawing (brand guide section 6, Saucing the bowl; F04 layer 6): the one vector layer, since
// its color is a live mix. A stand-in on the tilted surface until sauce has its own design. A drizzle is one painted squeeze-bottle wave, level across the middle of
// the bowl, drawn like the food art: a fine dark line, two tones with a hard darker band to the lower
// right, a few crisp shines, a tight contact shadow and a faint stain. A wide mask stroke along the
// center line reveals it (the entrance draws that stroke). A dollop pools in the center with a
// radial highlight; only a dollop ever gets the goo filter.
import { COLOR } from "../styles/tokens.ts";
import {
  BOTTLE_TIP,
  DRIZZLE_PAINT,
  dollopGloss,
  dollopPath,
  drizzleBead,
  drizzleInks,
  drizzlePath,
  drizzleShines,
  fmt as f,
  sauceEdge,
} from "./geometry.ts";
import { BOWL } from "./types.ts";

export type SauceStyle = "drizzle" | "dollop";

// The pure sauce geometry lives in geometry.ts so the export render (T35) can use it without JSX.
export { dollopPath, drizzlePath, sauceEdge } from "./geometry.ts";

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
 * The parts of one sauce, inside its `sauce-<n>` layer. `hit` is a wide transparent stroke so the
 * line is easy to tap. Parts are tagged `data-part` for the entrances and tests; `idPrefix` keeps
 * the drizzle's own masks and filters unique per bowl.
 */
export function SauceStrokes(p: {
  index: number;
  style: SauceStyle;
  color: string;
  bothDollops: boolean;
  glossId: string;
  idPrefix: string;
}) {
  const edge = sauceEdge(p.color);
  if (p.style === "dollop") {
    const d = dollopPath(p.index, p.bothDollops);
    const g = dollopGloss(p.index, p.bothDollops);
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
          cx={f(g.cx)}
          cy={f(g.cy)}
          rx={f(g.rx)}
          ry={f(g.ry)}
          fill={`url(#${p.glossId})`}
          pointerEvents="none"
          data-part="highlight"
        />
      </>
    );
  }
  return <Drizzle index={p.index} color={p.color} idPrefix={p.idPrefix} />;
}

const ROUND = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
const FULL = {
  maskUnits: "userSpaceOnUse",
  x: 0,
  y: 0,
  width: BOWL.size,
  height: BOWL.size,
} as const;

function Drizzle(p: { index: number; color: string; idPrefix: string }) {
  const d = drizzlePath(p.index);
  const w = drizzleBead(p.index);
  const ink = drizzleInks(p.color);
  const id = (part: string) => `${p.idPrefix}-${part}`;
  const P = DRIZZLE_PAINT;
  return (
    <>
      <defs>
        <mask id={id("reveal")} {...FULL}>
          <path d={d} {...ROUND} stroke="white" strokeWidth={f(w * 3)} data-part="reveal" />
        </mask>
        <mask id={id("bead")} {...FULL}>
          <path d={d} {...ROUND} stroke="white" strokeWidth={f(w)} />
        </mask>
        <filter id={id("stain")} x="-10%" y="-10%" width="120%" height="120%">
          <feMorphology operator="dilate" radius={f(P.stainDilate)} />
          <feGaussianBlur stdDeviation={f(P.stainBlur)} />
        </filter>
        <filter id={id("contact")} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation={f(P.contactBlur)} />
        </filter>
      </defs>
      <path d={d} {...ROUND} stroke="transparent" strokeWidth={70} data-part="hit" />
      <g mask={`url(#${id("reveal")})`} pointerEvents="none" data-part="drizzle">
        <path
          d={d}
          {...ROUND}
          stroke={p.color}
          strokeOpacity={0.22}
          strokeWidth={f(w)}
          filter={`url(#${id("stain")})`}
          data-part="stain"
        />
        <path
          d={d}
          {...ROUND}
          stroke={COLOR.ink}
          strokeOpacity={0.55}
          strokeWidth={f(w)}
          transform={`translate(${f(P.contact.x)} ${f(P.contact.y)})`}
          filter={`url(#${id("contact")})`}
          data-part="contact"
        />
        <path
          d={d}
          {...ROUND}
          stroke={ink.line}
          strokeOpacity={0.85}
          strokeWidth={f(w + 2 * P.outline)}
          data-part="edge"
        />
        <path d={d} {...ROUND} stroke={ink.band} strokeWidth={f(w)} data-part="band" />
        <g mask={`url(#${id("bead")})`}>
          <path
            d={d}
            {...ROUND}
            stroke={p.color}
            strokeWidth={f(w)}
            transform={`translate(${f(P.light.x)} ${f(P.light.y)})`}
            data-part="color"
          />
        </g>
        <g data-part="highlight">
          {drizzleShines(p.index).map((s) => (
            <path
              key={s}
              d={s}
              {...ROUND}
              stroke={COLOR.card}
              strokeOpacity={0.9}
              strokeWidth={f(w * 0.2)}
            />
          ))}
        </g>
      </g>
      <BottleTip edge={ink.line} color={p.color} />
    </>
  );
}

/** The squeeze bottle's tip: hidden at rest; the drizzle entrance moves it along the line. */
function BottleTip(p: { edge: string; color: string }) {
  const b = BOTTLE_TIP.body;
  return (
    <g data-part="tip" opacity={0} pointerEvents="none">
      <g transform={`rotate(${String(BOTTLE_TIP.turn)})`}>
        <path d={BOTTLE_TIP.nozzle} fill={p.edge} />
        <rect
          x={f(b.x)}
          y={f(b.y)}
          width={f(b.w)}
          height={f(b.h)}
          rx={f(b.r)}
          fill={p.color}
          stroke={p.edge}
          strokeWidth={4}
        />
      </g>
    </g>
  );
}
