// A bowl at rest (W11, W15, W16; T71). Near the viewport it is the painted bowl. Until then, and
// until its images have loaded, it is a small vector bowl at the same camera, a handful of
// nodes and no images, so a long list never costs what the live bowl's images do. Without a bowl it
// is the empty bowl.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { MOUND, bowlImage, floorPath, ovalOf, portionBox, projectY } from "../../art/geometry.ts";
import { BowlPhoto, FoodClip, Surface } from "../../art/layers.tsx";
import { drawOrder } from "../../art/placement.ts";
import { BOWL } from "../../art/types.ts";
import type { Bowl, DerivedBowl } from "../../contracts/domain.ts";
import { PaintedBowl, bowlArt, bowlArtSrcs, type BowlArt } from "./PaintedBowl.tsx";
import { useNearViewport } from "./nearViewport.ts";
import styles from "./MyBowls.module.css";

const { cx } = BOWL;
const n = String;

/** Loads and decodes an image. Rejects when it will not load, so the vector bowl stays. */
function loadImage(src: string): Promise<void> {
  const img = new Image();
  img.src = src;
  return typeof img.decode === "function" ? img.decode() : Promise.resolve();
}

function VectorBowl(p: { uid: string; art: BowlArt; sauces: DerivedBowl["sauces"] }) {
  const { vessel, floors, spots } = p.art;
  return (
    <>
      <Surface />
      {/* The layer's own vector bowl, which it draws for a placeholder. */}
      <BowlPhoto art={{ ...vessel, placeholder: true }} />
      <FoodClip id={`${p.uid}-food`} />
      <g clipPath={`url(#${p.uid}-food)`}>
        {floors.map((i) => (
          <path key={i.key} d={floorPath(i.half)} fill={i.art.dominant} />
        ))}
        {drawOrder(spots.map((i) => i.spot))
          .flatMap((at) => spots[at] ?? [])
          .map(({ key, spot, art }) => {
            const e = ovalOf(portionBox(MOUND, spot.size));
            return (
              <ellipse
                key={key}
                className={styles["thumbSpot"]}
                cx={spot.x + e.cx}
                cy={spot.y + e.cy}
                rx={e.rx}
                ry={e.ry}
                fill={art.dominant}
                data-part="mound"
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
      </g>
    </>
  );
}

export function BowlThumb(p: { bowl: Bowl | null; sauces: DerivedBowl["sauces"] }) {
  const svg = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const art = useMemo(() => bowlArt(p.bowl), [p.bowl]);
  const near = useNearViewport(svg);
  // The art that has loaded, not a flag: another bowl in the same place starts over.
  const [loaded, setLoaded] = useState<BowlArt | null>(null);
  const ready = loaded === art;

  useEffect(() => {
    if (!near || ready) return;
    let live = true;
    // Only the bowl itself is a must: the layers' own stand-in covers a missing base or topping.
    const must = bowlImage(art.vessel)?.src;
    const load = (src: string) =>
      src === must ? loadImage(src) : loadImage(src).catch(() => undefined);
    Promise.all(bowlArtSrcs(art).map(load)).then(
      () => {
        if (live) setLoaded(art);
      },
      // Offline or missing: the vector bowl stays, and coming near again retries.
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [near, ready, art]);

  const painted = near && ready;
  const Drawn = painted ? PaintedBowl : VectorBowl;
  return (
    <svg
      ref={svg}
      className={styles["thumb"]}
      viewBox={`0 0 ${n(BOWL.size)} ${n(BOWL.size)}`}
      aria-hidden="true"
      data-bowl={painted ? "painted" : "vector"}
    >
      <Drawn uid={uid} art={art} sauces={p.sauces} />
    </svg>
  );
}
