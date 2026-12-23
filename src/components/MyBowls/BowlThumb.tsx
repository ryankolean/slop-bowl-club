// A small vector render of a saved bowl for its My bowls row (W11): the food's surface in its base
// colors, a mound per topping resting on its spot, in its art's dominant color, and a stroke per
// sauce. A handful of nodes per row, so a long list never costs what the live bowl's images do.
import { MOUND, floorPath, ovalOf, portionBox, projectY } from "../../art/geometry.ts";
import { BOWL } from "../../art/types.ts";
import { drawOrder, getArt, spotLayout } from "../../art/placement.ts";
import type { Bowl, DerivedBowl } from "../../contracts/domain.ts";
import styles from "./MyBowls.module.css";

const { cx, rim } = BOWL;
const n = String;

export function BowlThumb(p: { bowl: Bowl | null; sauces: DerivedBowl["sauces"] }) {
  const toppings = p.bowl ? [...p.bowl.protein, ...p.bowl.veg] : [];
  const bases = p.bowl?.base ?? [];
  const [left, right] = bases;
  const spots = spotLayout(toppings.length);
  return (
    <svg
      className={styles["thumb"]}
      viewBox={`0 0 ${String(BOWL.size)} ${String(BOWL.size)}`}
      aria-hidden="true"
    >
      <ellipse className={styles["thumbRim"]} cx={cx} cy={rim.cy} rx={rim.rx} ry={rim.ry} />
      {left && <path d={floorPath(right ? "left" : "full")} fill={getArt(left.id).dominant} />}
      {right && <path d={floorPath("right")} fill={getArt(right.id).dominant} />}
      {drawOrder(spots).map((i) => {
        const spot = spots[i];
        if (!spot) return null;
        const e = ovalOf(portionBox(MOUND, spot.size));
        return (
          <ellipse
            key={spot.index}
            className={styles["thumbSpot"]}
            cx={spot.x + e.cx}
            cy={spot.y + e.cy}
            rx={e.rx}
            ry={e.ry}
            fill={getArt(toppings[i]?.id ?? "").dominant}
          />
        );
      })}
      {p.sauces.map((s, i) => (
        <path
          key={i}
          d={`M${n(cx - 330)} ${n(projectY(420 + i * 140))}C${n(cx - 150)} ${n(projectY(240 + i * 140))} ${n(cx + 50)} ${n(projectY(560 + i * 140))} ${n(cx + 330)} ${n(projectY(380 + i * 140))}`}
          className={styles["thumbSauce"]}
          stroke={s.color}
        />
      ))}
    </svg>
  );
}
