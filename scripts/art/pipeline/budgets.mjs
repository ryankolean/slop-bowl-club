// @ts-check
// Size budgets per kit file (2x WebP), shared by the pipeline and `npm run art:lint`.
// Spec, Ingredient art: hero 320 px square 25 KB, bowl 60 KB, linen tile 20 KB.
// Brand guide section 7, Departures: portion cutout 384 px 45 KB, base-in-bowl 640 px 60 KB.
// Each 2x file has an @1x twin at half the size, held to the same byte budget.

/** @typedef {"portion" | "base" | "ramekin" | "bowl" | "linen" | "gear"} Kind */
/** @typedef {{ px: number, kb: number, square?: boolean }} Budget long edge in px, size in KB */
/** @typedef {"hero" | "portion" | "base" | "bowl" | "linen" | "gear"} BudgetName */
/** @typedef {"hero" | "portion" | "base"} KitFile */

/** @type {Record<BudgetName, Budget>} */
export const BUDGETS = {
  hero: { px: 320, kb: 25, square: true },
  portion: { px: 384, kb: 45 },
  base: { px: 640, kb: 60 },
  bowl: { px: 640, kb: 60 },
  linen: { px: 512, kb: 20, square: true },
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
  ramekin: [{ file: "hero", budget: "hero" }],
  bowl: [{ file: "hero", budget: "bowl" }],
  linen: [{ file: "hero", budget: "linen" }],
  gear: [{ file: "hero", budget: "gear" }],
};

/** Budgets whose files are cutouts with clear corners; every other file is opaque. */
export const CUTOUT_BUDGETS = new Set(["portion", "base", "bowl", "gear"]);
