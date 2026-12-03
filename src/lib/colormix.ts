// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T15, which
// implements it and deletes __STUB__.
import type { Sauce } from "../contracts/domain.ts";

export const __STUB__ = true;

// Weighted by colorWeight, averaged in linear-light sRGB, returned as "#rrggbb".
export const mixColor: (sauce: Sauce) => string = () => "#000000";

// From the sauce's base component.
export const sauceStyle: (sauce: Sauce) => "drizzle" | "dollop" = () => "drizzle";
