// A house bowl's picture, rendered at build time by scripts/postbuild.d/12-bowl-pictures.mjs (T71).
// Always beside the bowl's name, so its alt is empty. A dev or fixtures build has no pictures, and a
// request can fail: then the bowl draws itself from the art layers.
import { useMemo, useState } from "react";
import type { Archetype } from "../../contracts/domain.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { BowlThumb } from "./BowlThumb.tsx";

/** Each picture's width and height in pixels; bowl-pictures-postbuild.test.ts holds the files to them. */
export const PICTURE_PX = 576;
/** For the landing's twelve, never wider than 99 CSS px: a full one there is 90% waste. */
export const SMALL_PX = 300;

export function pictureSrc(slug: string, small = false): string {
  return `/bowls/${slug}${small ? "-small" : ""}.webp`;
}

function DrawnBowl({ archetype }: { archetype: Archetype }) {
  const { sauces } = useMemo(() => deriveBowl(archetype.bowl), [archetype]);
  return <BowlThumb bowl={archetype.bowl} sauces={sauces} />;
}

export function BowlPicture({ archetype, small }: { archetype: Archetype; small?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <DrawnBowl archetype={archetype} />;
  const px = small ? SMALL_PX : PICTURE_PX;
  return (
    <img
      src={pictureSrc(archetype.slug, small)}
      alt=""
      width={px}
      height={px}
      loading="lazy"
      decoding="async"
      onError={() => {
        setFailed(true);
      }}
    />
  );
}
