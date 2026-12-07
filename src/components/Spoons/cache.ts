// Published bowls already read in this page, so Back to one paints without a second request. Kept
// free of browser-only imports: the w16 fixtures prime it, and the visual harness loads fixtures in
// Node.
import type { BowlRes } from "./community.ts";

const cache = new Map<string, BowlRes>();

export function primeBowl(bowl: BowlRes): void {
  cache.set(bowl.id, bowl);
}

export function cachedBowl(id: string): BowlRes | undefined {
  return cache.get(id);
}
