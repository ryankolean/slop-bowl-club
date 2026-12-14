// Item lists for the set-down tail (design section 2 and 3). Forms do not change: these are
// per-item details layered on a form's recipe.

/** Soft food jiggles after contact. */
export const SOFT: ReadonlySet<string> = new Set(["eggs", "tofu", "paneer"]);

/** Glossy food gets one glint after the still beat. */
export const GLOSSY: ReadonlySet<string> = new Set([
  "eggs",
  "salmon",
  "tuna",
  "chicken-thigh",
  "steak",
  "avocado",
  "tomato-cherry",
]);
