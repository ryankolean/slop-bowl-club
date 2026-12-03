// Contract C10 safe-fake stub. Ownership passes to T36, which uses the Web Share API with a
// clipboard fallback for links and deletes __STUB__. Until then nothing can be shared.
import type { ShareAdapter } from "./types.ts";

export const __STUB__ = true;

export function createShare(): ShareAdapter {
  return {
    canShareFiles: () => false,
    shareFiles: () => Promise.resolve("failed"),
    shareLink: () => Promise.resolve("failed"),
  };
}
