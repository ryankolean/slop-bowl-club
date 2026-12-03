// Contract C10 safe-fake stub: no-op. Ownership passes to T40, which vibrates where supported and
// deletes __STUB__.
import type { HapticsAdapter } from "./types.ts";

export const __STUB__ = true;

export function createHaptics(): HapticsAdapter {
  return { tap: () => undefined };
}
