// The nine allergen icons plus "none" (spec: Ingredient art; allergen icons stay vector). Simple
// filled glyphs on a 24 unit grid in the ink color, so they hold 3:1 on every background; the
// allergen color lives on the tag's border, never only here.
import type { Allergen } from "../../contracts/domain.ts";

export type IconKind = Allergen | "none";

const PATHS: Readonly<Record<IconKind, string>> = {
  // Two-lobed shell.
  peanut:
    "M12 2.5c3 0 4.8 2.3 4.4 5-.3 1.6-1.5 2.6-1.5 4.5s1.2 2.9 1.5 4.5c.4 2.7-1.4 5-4.4 5s-4.8-2.3-4.4-5c.3-1.6 1.5-2.6 1.5-4.5S7.9 9.1 7.6 7.5C7.2 4.8 9 2.5 12 2.5Z",
  // Acorn: cap over a rounded nut.
  treenut:
    "M11 2h2v2.1c3.6.4 6.5 2.5 6.5 5.4H4.5C4.5 6.6 7.4 4.5 11 4.1V2Zm-5 9h12c0 5-2.6 9.5-6 11-3.4-1.5-6-6-6-11Z",
  // Three seeds.
  sesame:
    "M8 3c1.9 1.4 2.8 3.4 2.4 5.4C9.2 8.7 7.8 8.1 7 6.9 6.3 5.7 6.9 4.1 8 3Zm8 2c1.1 1.1 1.7 2.7 1 3.9-.8 1.2-2.2 1.8-3.4 1.5-.4-2 .5-4 2.4-5.4ZM12 12c1.6 1.6 2.3 3.7 1.6 5.6-.7 1.8-2.1 2.8-3.4 2.9-.9-1.9-.4-4.1 1-5.9.2-.9.5-1.8.8-2.6Z",
  // Pod with two beans.
  soy: "M5 17c-2-2-1.5-5.5 1-7.5 2-1.6 3.5-1.4 5-3S13.4 3 16 3c3 0 5 2.2 5 5 0 2.6-2 4-3.5 5.5s-1.4 3-3 5c-2 2.5-5.5 3-7.5 1L5 17Zm4.5-2a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm5-5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  // Wheat ear.
  gluten:
    "M11 22V9.6C9 9 7.5 7.2 7.5 5c2 0 3.5 1.2 3.5 1.2V2h2v4.2S14.5 5 16.5 5c0 2.2-1.5 4-3.5 4.6V12c.8-1 2.1-1.6 3.5-1.6 0 2.2-1.5 4-3.5 4.6V22h-2Zm0-7c-2-.6-3.5-2.4-3.5-4.6 1.4 0 2.7.6 3.5 1.6v3Z",
  // Milk carton.
  dairy: "M8 2h8v3l3 4v13H5V9l3-4V2Zm0 10v7h8v-7H8Z",
  // Egg.
  egg: "M12 2c3.9 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3.1-11 7-11Z",
  // Fish facing left.
  fish: "M2 12c2.5-4 6-6 10-6 3.3 0 5.6 1.6 7.2 3.4L22 7v10l-2.8-2.4C17.6 16.4 15.3 18 12 18c-4 0-7.5-2-10-6Zm6-1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z",
  // Curled shrimp.
  shellfish:
    "M14 3a8 8 0 0 1 0 16h-2.5l-3 3-1-3.5L4 17l3.5-1.5V14h6.5a3 3 0 0 0 0-6H9.5C9.5 5.2 11.4 3 14 3Z",
  // Check in a circle.
  none: "M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm4.3 6.3-5.8 5.8-2.8-2.8-1.4 1.4 4.2 4.2 7.2-7.2-1.4-1.4Z",
};

export function AllergenIcon({ kind }: { kind: IconKind }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-icon={kind}>
      <path d={PATHS[kind]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
