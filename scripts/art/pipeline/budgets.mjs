// @ts-check
// Size budgets per kit file (2x WebP), shared by the pipeline and `npm run art:lint`.
// Spec, Ingredient art: hero 320 px 25 KB, at the card's 4:3 for food and square for a sauce chip. Drawn look design, Art: the empty bowl is the
// largest thing on screen, so it gets 960 px and 80 KB. Portion cutout 384 px 45 KB, base food
// surface 640 px 60 KB.
// Each 2x file has an @1x twin at half the size, held to the same byte budget.

/** @typedef {"portion" | "base" | "ramekin" | "bowl" | "gear"} Kind */
/** @typedef {{ px: number, kb: number, h?: number }} Budget long edge in px, size in KB, fixed height */
/** @typedef {"hero" | "chip" | "portion" | "base" | "bowl" | "gear"} BudgetName */
/** @typedef {"hero" | "portion" | "base"} KitFile */

/** @type {Record<BudgetName, Budget>} */
export const BUDGETS = {
  hero: { px: 320, h: 240, kb: 25 },
  chip: { px: 320, h: 320, kb: 25 },
  portion: { px: 384, kb: 45 },
  base: { px: 640, kb: 60 },
  bowl: { px: 960, kb: 80 },
  // Sauce cup and squeeze bottle: not in the spec's table; held to the portion budget.
  gear: { px: 384, kb: 45 },
};

/**
 * The 2x files a kit of each kind holds, and the budget each is held to. `hero` is always the
 * ArtEntry hero; a topping adds `portion` and a base adds `base`.
 * @type {Record<Kind, { file: KitFile, budget: BudgetName }[]>}
 */
export const KIT_FILES = {
  portion: [
    { file: "hero", budget: "hero" },
    { file: "portion", budget: "portion" },
  ],
  base: [
    { file: "hero", budget: "hero" },
    { file: "base", budget: "base" },
  ],
  ramekin: [{ file: "hero", budget: "chip" }],
  bowl: [{ file: "hero", budget: "bowl" }],
  gear: [{ file: "hero", budget: "gear" }],
};
