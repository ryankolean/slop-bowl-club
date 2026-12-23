// The finished bowl from the shared art layers, at rest and from 1x art (T71): what My bowls, the
// feed and a published bowl show. The layers are the live bowl's own, so every page draws one bowl.
import {
  Base,
  BowlPhoto,
  FoodClip,
  Steam,
  Surface,
  Topping,
  baseArtUnder,
} from "../../art/layers.tsx";
import { baseImage, bowlImage, portionImage } from "../../art/geometry.ts";
import { drawOrder, getArt } from "../../art/placement.ts";
import { DollopGloss, SauceStrokes } from "../../art/sauce.tsx";
import type { ManifestEntry } from "../../art/types.ts";
import type { Bowl, DerivedBowl, Img } from "../../contracts/domain.ts";
import { floorItems, spotItems, type FloorItem, type SpotItem } from "../Bowl/items.ts";

const small = (img: Img): Img => ({ ...img, src: img.src1x ?? img.src });

/** An entry drawing its 1x files. Placeholders have none and stay as they are. */
function art1x(art: ManifestEntry): ManifestEntry {
  return {
    ...art,
    hero: small(art.hero),
    ...(art.portion ? { portion: small(art.portion) } : {}),
    ...(art.base ? { base: small(art.base) } : {}),
  };
}

/** What a painted bowl draws. No bowl draws the empty one. */
export type BowlArt = { vessel: ManifestEntry; floors: FloorItem[]; spots: SpotItem[] };

export function bowlArt(bowl: Bowl | null): BowlArt {
  const floors = bowl ? floorItems(bowl) : [];
  const spots = bowl ? spotItems(bowl) : [];
  return {
    vessel: art1x(getArt("bowl")),
    floors: floors.map((i) => ({ ...i, art: art1x(i.art) })),
    spots: spots.map((i) => ({ ...i, art: art1x(i.art) })),
  };
}

/** Every image the painted bowl shows, once each. */
export function bowlArtSrcs({ vessel, floors, spots }: BowlArt): string[] {
  const bowl = bowlImage(vessel);
  return [
    ...new Set([
      ...(bowl ? [bowl.src] : []),
      ...floors.map((i) => baseImage(i.art).src),
      ...spots.map((i) => portionImage(i.art, i.spot.size).src),
    ]),
  ];
}

/** The bowl's layers, for inside an `<svg>` with the C6 viewBox. `uid` keeps its ids its own. */
export function PaintedBowl(p: { uid: string; art: BowlArt; sauces: DerivedBowl["sauces"] }) {
  const { vessel, floors, spots } = p.art;
  const sauces = p.sauces.slice(0, 2);
  const bothDollops = sauces.length === 2 && sauces.every((s) => s.style === "dollop");
  const bases = floors.map((i) => i.art);
  const glossId = `${p.uid}-gloss`;
  return (
    <>
      <defs>
        <DollopGloss id={glossId} />
      </defs>
      <Surface />
      <BowlPhoto art={vessel} />
      <FoodClip id={`${p.uid}-food`} />
      <g data-part="food" clipPath={`url(#${p.uid}-food)`}>
        {floors.map((i) => (
          <g key={i.key} data-layer={`floor-${String(i.index)}`}>
            <Base clipId={`${p.uid}-floor-${String(i.index)}`} half={i.half} art={i.art} />
          </g>
        ))}
        {drawOrder(spots.map((i) => i.spot))
          .flatMap((n) => spots[n] ?? [])
          .map((i) => (
            <g key={i.key} data-layer={`wedge-${String(i.index)}`}>
              <Topping
                clipId={`${p.uid}-wedge-${String(i.index)}`}
                spot={i.spot}
                portion={i.portion}
                art={i.art}
                base={baseArtUnder(i.spot, bases)}
              />
            </g>
          ))}
        {sauces.map((s, i) => (
          <g key={i} data-layer={`sauce-${String(i)}`}>
            <SauceStrokes
              index={i}
              style={s.style}
              color={s.color}
              bothDollops={bothDollops}
              glossId={glossId}
              idPrefix={`${p.uid}-sauce-${String(i)}`}
            />
          </g>
        ))}
      </g>
      {/* An empty bowl has nothing hot in it. */}
      {floors.length + spots.length > 0 && <Steam />}
    </>
  );
}
