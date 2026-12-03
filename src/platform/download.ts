// Contract C10 safe-fake stub. Ownership passes to T36, which saves through an object URL and an
// anchor download, and deletes __STUB__.
import type { DownloadAdapter } from "./types.ts";

export const __STUB__ = true;

export function createDownload(): DownloadAdapter {
  return { save: () => Promise.resolve("failed") };
}
