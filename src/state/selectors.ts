// Contract C5 safe-fake stub. Ownership passes to T17, which implements it and deletes __STUB__.
import type { BowlState } from "./types.ts";

export const __STUB__ = true;

export const canNext: (s: BowlState) => boolean = () => false;

export const canReveal: (s: BowlState) => boolean = () => false;

// True when validateSauce(draft) (C3) is empty.
export const canCommitDraft: (s: BowlState) => boolean = () => false;

// Text for the live region, or null when nothing worth announcing changed.
export const liveSummary: (prev: BowlState, next: BowlState) => string | null = () => null;
