// Contract C10 safe-fake stub: silent, but remembers mute. Ownership passes to T40, which builds
// the sound engine and deletes __STUB__.
import type { AudioAdapter } from "./types.ts";

export const __STUB__ = true;

export function createAudio(): AudioAdapter {
  // Sound is on by default (spec, Sound).
  let muted = false;
  return {
    unlock: () => Promise.resolve(),
    play: () => undefined,
    muted: () => muted,
    setMuted(m) {
      muted = m;
    },
  };
}
