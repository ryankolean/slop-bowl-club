// One poured sauce (F04 layer 6; T73): the one vector layer, since its color is a live mix. What it
// draws and where are worked out in saucePaint.ts and saucePlacement.ts, which the export shares; this only renders it.
import { fmt as f, HIT_RADIUS } from "./geometry.ts";
import { paintSauce, type SaucePaint } from "./saucePaint.ts";
import type { Pour } from "./saucePlacement.ts";

function Shape({ d, fill, opacity, transform, part }: SaucePaint & { part?: string }) {
  return (
    <path
      d={d}
      transform={transform ?? undefined}
      fill={fill}
      opacity={opacity === 1 ? undefined : f(opacity)}
      data-part={part}
    />
  );
}

/**
 * One sauce, inside its `sauce-<n>` layer: a see-through `hit` area a finger wide, and the paint, in
 * parts tagged `data-part` that move on their own (`shade`, `body`, `drips`, `pool`, `highlight`).
 */
export function SaucePour({ pour, color }: { pour: Pour; color: string }) {
  const { transform, parts } = paintSauce(color, pour);
  const { hit } = pour;
  return (
    <>
      <rect
        x={f(hit.x)}
        y={f(hit.y)}
        width={f(hit.w)}
        height={f(hit.h)}
        rx={f(HIT_RADIUS)}
        fill="transparent"
        data-part="hit"
      />
      <g transform={transform} pointerEvents="none" data-look={pour.look} data-color={color}>
        {parts.map(({ part, paint }, i) => {
          const [only] = paint;
          if (only && paint.length === 1) return <Shape key={i} {...only} part={part} />;
          return (
            <g key={i} data-part={part}>
              {paint.map((shape, n) => (
                <Shape key={n} {...shape} />
              ))}
            </g>
          );
        })}
      </g>
    </>
  );
}
