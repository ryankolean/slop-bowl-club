// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T16, which
// implements it and deletes __STUB__.
export const __STUB__ = true;

// FNV-1a 32-bit, unsigned.
export const seedFrom: (code: string, salt?: string) => number = () => 0;

// The standard mulberry32 generator: values in [0, 1).
export const mulberry32: (seed: number) => () => number = () => () => 0;
