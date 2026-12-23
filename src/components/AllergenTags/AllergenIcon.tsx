// The nine allergen icons plus "none" (spec: Ingredient art; allergen icons stay vector). Pen
// drawings on a 24 unit grid: a 2 px line in the ink color, none of it quite straight, so they hold
// 3:1 on every background; the allergen color lives on the tag's border, never only here.
import type { Allergen } from "../../contracts/domain.ts";

export type IconKind = Allergen | "none";

const PATHS: Readonly<Record<IconKind, string>> = {
  // Two-lobed shell with a few dimples.
  peanut:
    "M12.2 2.2c2.9.1 4.9 2.3 4.6 5-.2 1.8-1.5 2.7-1.4 4.5 0 1.9 1.7 2.8 1.9 5 .2 2.8-2.1 5.2-5.2 5.2-3.2 0-5.5-2.3-5.3-5.2.2-2.2 1.8-3.1 1.8-4.9 0-1.9-1.4-2.7-1.5-4.6-.2-2.8 2.1-5.1 5.1-5zM11.3 7.1h.1M13 15.6h.1M11 18.1h.1",
  // Acorn: cap over a rounded nut.
  treenut:
    "M3.9 10.3c.1-3.6 3.6-5.7 8-5.8 4.6 0 8.1 2 8.3 5.7-5.3 1-11 .9-16.3.1zM5.8 10.7c.1 5 2.4 8.9 6.3 11.1 3.8-2.4 6-6.2 6.1-11.2M12 4.3c-.1-.9.2-1.7.8-2.3",
  // Three seeds.
  sesame:
    "M7.5 2.7c2.4 1.9 3.3 4.3 2.2 6.2-1.1 1.6-3.6 1.7-4.7.1-1.2-1.9-.1-4.4 2.5-6.3zM17.2 4.6c2.4 2 3.2 4.4 2 6.3-1.1 1.5-3.6 1.5-4.6-.1-1.2-1.9 0-4.4 2.6-6.2zM11.3 13.1c2.5 1.9 3.4 4.3 2.3 6.3-1.1 1.6-3.7 1.7-4.8 0-1.1-1.9 0-4.4 2.5-6.3z",
  // Pod with three beans.
  soy: "M3 18.6c-1-4.2 1.2-7.6 5-9.4 4.2-1.9 6.8-2.6 9-6.6 4 1.9 5.2 6.3 3.3 10.4-2.7 5.5-10.6 8.8-17.3 5.6zM7.7 15.2h.1M12.2 13.3h.1M16.2 9.7h.1",
  // Wheat ear.
  gluten:
    "M12.1 22c-.2-5 .1-9.6-.1-14.2M12 7.7c-1.8-1.8-1.7-4 .1-5.7 1.8 1.8 1.7 3.9-.1 5.7zM11.9 13c-2.9-.2-4.8-1.9-5.2-4.8M12.1 13c2.9-.2 4.8-2 5.1-4.9M11.9 18.2c-3-.1-5.2-1.9-5.6-4.9M12.1 18.2c3-.1 5.2-2 5.5-5",
  // Milk carton.
  dairy:
    "M8.6 2.4c2.3-.1 4.6-.1 6.9 0 0 .9 0 1.8-.1 2.7 1 1.5 2 2.9 3.1 4.4.1 4 .1 8-.1 12.1-4.3.2-8.6.2-12.9 0-.1-4.1-.1-8.1 0-12.1 1.1-1.5 2.1-2.9 3.2-4.4-.1-.9-.1-1.8-.1-2.7zM8.8 5.2c2.2.1 4.3.1 6.5 0M5.6 13.6c4.2.2 8.5.2 12.8 0",
  // Egg with a shine.
  egg: "M12.1 2.2c4 .1 7.1 6 7.1 11.1-.1 4.9-3.2 8.6-7.3 8.5-4.2 0-7.2-3.7-7.1-8.6.1-5.1 3.3-11 7.3-11zM8.6 13.2c.1-2.3.8-4.2 2.1-5.6",
  // Fish facing left.
  fish: "M1.9 12.2c2.7-4 6.2-6.1 10-6 3.2.1 5.6 1.8 7 4.3l3.2-3.3c-.7 3.3-.7 6.5.1 9.7l-3.3-3.2c-1.5 2.6-3.9 4.2-7.1 4.2-3.7 0-7.2-1.8-9.9-5.7zM7.2 11.2h.1M11.6 9.6c1 1.7 1 3.5-.1 5.2",
  // Curled shrimp.
  shellfish:
    "M4.6 9C8 4 14.8 3.4 18.6 7.2c3.4 3.8 2.3 9.6-2.3 11.9-1.3.6-2.6.8-4 .7l-.1-4.3c2.1.1 3.6-1 3.7-2.8 0-1.9-1.6-2.9-3.7-3-2.6-.1-5.2.2-7.6-.7zM12.2 17.7c-1.8-.4-3.7-1.4-5.4-2.7.3 2.1.2 4.2-.5 6.3 2.1-.8 4.2-1.9 5.9-3.6zM4.6 9C3.4 7.1 2.8 5 3 2.8M9.6 7.4h.1",
  // Check in a circle.
  none: "M12.2 2.2c5.4 0 9.7 4.4 9.6 9.9-.1 5.4-4.4 9.7-9.8 9.7-5.5-.1-9.8-4.4-9.8-9.8.1-5.5 4.5-9.8 10-9.8zM7.4 12.7c1.3.8 2.4 1.9 3.2 3.3 1.5-3.2 3.5-5.8 6.1-7.9",
};

export function AllergenIcon({ kind }: { kind: IconKind }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      data-icon={kind}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[kind]} />
    </svg>
  );
}
