// Contract C10 safe-fake stub: no-op. Ownership passes to T34, which batches names and sends them
// with sendBeacon on pagehide, and deletes __STUB__.
import type { AnalyticsAdapter } from "./types.ts";

export const __STUB__ = true;

export function createAnalytics(): AnalyticsAdapter {
  return { track: () => undefined };
}
