// A small flat render of a saved bowl for its My bowls row (W11): the floor in its base colors, a
// wedge per topping in its art's dominant color and a stroke per sauce. A handful of nodes per row,
// so a long list never costs what the live bowl's layers and pieces do.
import { BOWL, type Wedge } from "../../art/types.ts";
import { getArt, wedgeLayout } from "../../art/placement.ts";
import type { Bowl, DerivedBowl } from "../../contracts/domain.ts";
import styles from "./MyBowls.module.css";

const { cx, cy, rim, floor } = BOWL;

function point(angle: number, r: number): string {
  // Wedges run clockwise from 12 o'clock (C6).
  return `${(cx + r * Math.sin(angle)).toFixed(1)} ${(cy - r * Math.cos(angle)).toFixed(1)}`;
}

function circle(r: number): string {
  return `M${point(0, r)}A${String(r)} ${String(r)} 0 1 1 ${point(Math.PI, r)}A${String(r)} ${String(r)} 0 1 1 ${point(0, r)}Z`;
}

// A lone topping is a full ring: drawn as two circles under fill-rule evenodd so the floor shows
// through the middle, as in the live bowl.
function wedge(w: Wedge): string {
  if (w.end - w.start >= 2 * Math.PI - 1e-9) return `${circle(w.r1)}${circle(w.r0)}`;
  const large = w.end - w.start > Math.PI ? 1 : 0;
  return `M${point(w.start, w.r1)}A${String(w.r1)} ${String(w.r1)} 0 ${String(large)} 1 ${point(w.end, w.r1)}L${point(w.end, w.r0)}A${String(w.r0)} ${String(w.r0)} 0 ${String(large)} 0 ${point(w.start, w.r0)}Z`;
}

export function BowlThumb(p: { bowl: Bowl | null; sauces: DerivedBowl["sauces"] }) {
  const toppings = p.bowl ? [...p.bowl.protein, ...p.bowl.veg] : [];
  const bases = p.bowl?.base ?? [];
  const [left, right] = bases;
  return (
    <svg
      className={styles["thumb"]}
      viewBox={`0 0 ${String(BOWL.size)} ${String(BOWL.size)}`}
      aria-hidden="true"
    >
      <circle className={styles["thumbRim"]} cx={cx} cy={cy} r={rim} />
      {left && !right && <circle cx={cx} cy={cy} r={floor} fill={getArt(left.id).dominant} />}
      {left && right && (
        <>
          <path
            d={`M${String(cx)} ${String(cy - floor)}A${String(floor)} ${String(floor)} 0 0 0 ${String(cx)} ${String(cy + floor)}Z`}
            fill={getArt(left.id).dominant}
          />
          <path
            d={`M${String(cx)} ${String(cy - floor)}A${String(floor)} ${String(floor)} 0 0 1 ${String(cx)} ${String(cy + floor)}Z`}
            fill={getArt(right.id).dominant}
          />
        </>
      )}
      {wedgeLayout(toppings.length).map((w, i) => (
        <path
          key={w.index}
          className={styles["thumbWedge"]}
          fillRule="evenodd"
          d={wedge(w)}
          fill={getArt(toppings[i]?.id ?? "").dominant}
        />
      ))}
      {p.sauces.map((s, i) => (
        <path
          key={i}
          d={`M${String(cx - 330)} ${String(cy - 80 + i * 140)}C${String(cx - 150)} ${String(cy - 260 + i * 140)} ${String(cx + 50)} ${String(cy + 60 + i * 140)} ${String(cx + 330)} ${String(cy - 120 + i * 140)}`}
          className={styles["thumbSauce"]}
          stroke={s.color}
        />
      ))}
    </svg>
  );
}
