// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T15, which
// implements it and deletes __STUB__.
import type { Sauce, SaucePreset } from "../contracts/domain.ts";

export const __STUB__ = true;

// All preset components present with at most 1 extra; tie-break: most matched, fewest extras,
// catalog order.
export const matchPreset: (sauce: Sauce) => SaucePreset | null = () => null;

// The preset name, or a generated "<Flavor>-<flavor> <base> sauce".
export const sauceName: (sauce: Sauce) => string = () => "Mystery sauce";
