// A house bowl's picture, rendered at build time by scripts/postbuild.d/12-bowl-pictures.mjs (T71).
// Always beside the bowl's name, so its alt is empty. A dev or fixtures build has no pictures, and a
// request can fail: then the bowl draws itself from the art layers.
import { useMemo, useState } from "react";
import type { Archetype } from "../../contracts/domain.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { BowlThumb } from "./BowlThumb.tsx";

/** The picture's width and height in pixels; bowl-pictures-postbuild.test.ts holds the files to it. */
export const PICTURE_PX = 576;

export function pictureSrc(slug: string): string {
  return `/bowls/${slug}.webp`;
}

function DrawnBowl({ archetype }: { archetype: Archetype }) {
  const { sauces } = useMemo(() => deriveBowl(archetype.bowl), [archetype]);
  return <BowlThumb bowl={archetype.bowl} sauces={sauces} />;
}

export function BowlPicture({ archetype }: { archetype: Archetype }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <DrawnBowl archetype={archetype} />;
  return (
    <img
      src={pictureSrc(archetype.slug)}
      alt=""
      width={PICTURE_PX}
      height={PICTURE_PX}
      loading="lazy"
      decoding="async"
      onError={() => {
        setFailed(true);
      }}
    />
  );
}
