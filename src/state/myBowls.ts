// Contract C5 safe-fake stub. Ownership passes to T17, which stores sbc:v1:myBowls (newest first)
// and deletes __STUB__.
import type { SavedBowl } from "../contracts/domain.ts";

export const __STUB__ = true;

// Safe fakes: nothing is stored until T17.
export const listBowls: () => SavedBowl[] = () => [];
export const saveBowl: (code: string, name: string) => void = () => undefined;
export const removeBowl: (code: string) => void = () => undefined;
