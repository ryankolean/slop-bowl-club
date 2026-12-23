// The finished bowl from the shared art layers, at rest and from 1x art (T71): what My bowls, the
// feed and a published bowl show. The layers are the live bowl's own, so every page draws one bowl.
import { Base, BowlPhoto, FoodClip, Steam, Surface, Topping } from "../../art/layers.tsx";
import { baseImage, bowlImage, portionImage } from "../../art/geometry.ts";
import { drawOrder, getArt } from "../../art/placement.ts";
import { SaucePour } from "../../art/sauce.tsx";
import { pourSauces, sauceTarget, type Pour } from "../../art/saucePlacement.ts";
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
export type BowlArt = {
  vessel: ManifestEntry;
  floors: FloorItem[];
  spots: SpotItem[];
  pours: Pour[];
};

export function bowlArt(bowl: Bowl | null): BowlArt {
  const floors = bowl ? floorItems(bowl) : [];
  const spots = bowl ? spotItems(bowl) : [];
  return {
    vessel: art1x(getArt("bowl")),
    floors: floors.map((i) => ({ ...i, art: art1x(i.art) })),
    spots: spots.map((i) => ({ ...i, art: art1x(i.art) })),
    pours: pourSauces(
      bowl?.sauces ?? [],
      spots.map((i) => sauceTarget({ ...i, protein: i.step === "protein" })),
    ),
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
  const { vessel, floors, spots, pours } = p.art;
  const bases = floors.map((i) => i.art);
  return (
    <>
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
                bases={bases}
              />
            </g>
          ))}
        {p.sauces.map((s, i) => {
          const pour = pours[i];
          return (
            pour && (
              <g key={i} data-layer={`sauce-${String(i)}`}>
                <SaucePour pour={pour} color={s.color} />
              </g>
            )
          );
        })}
      </g>
      {/* An empty bowl has nothing hot in it. */}
      {floors.length + spots.length > 0 && <Steam />}
    </>
  );
}
