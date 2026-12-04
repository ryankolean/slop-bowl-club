// Rebuild from My bowls (T39a, SUMMIT-529) plays the same replay a `/s/` link gets. My bowls marks
// the exact bowl object it loads into the store; the Build page replays while the store still holds
// that object and clears the mark once the replay starts, so Edit and back to the Reveal (the same
// object) does not replay. Keyed on the object, not the code: a reload restores a new object and
// never replays, while a second Rebuild (a new decode) does.
import type { Bowl } from "../../contracts/domain.ts";

const pending = new WeakSet<Bowl>();

export function markRebuild(bowl: Bowl): void {
  pending.add(bowl);
}

export function rebuildPending(bowl: Bowl): boolean {
  return pending.has(bowl);
}

export function clearRebuild(bowl: Bowl): void {
  pending.delete(bowl);
}
