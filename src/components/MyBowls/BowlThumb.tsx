// A small flat render of a saved bowl for its My bowls row (W11): the floor in its base colors, a
// disc per topping in its spot on the ring, in its art's dominant color, and a stroke per sauce. A
// handful of nodes per row, so a long list never costs what the live bowl's images do.
import { BOWL } from "../../art/types.ts";
import { getArt, spotLayout } from "../../art/placement.ts";
import type { Bowl, DerivedBowl } from "../../contracts/domain.ts";
import styles from "./MyBowls.module.css";

const { cx, cy, rim, floor } = BOWL;
// A portion's disc: about the round share of its spot, as the live bowl crops a placeholder.
const DISC = 0.43;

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
      {spotLayout(toppings.length).map((spot, i) => (
        <circle
          key={spot.index}
          className={styles["thumbSpot"]}
          cx={spot.x}
          cy={spot.y}
          r={spot.size * DISC}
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
