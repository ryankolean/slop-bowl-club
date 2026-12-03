// Contract C10 haptics (T40). Vibrates where the browser supports it (Android Chrome); iPhone
// Safari has no vibration, so tap is a no-op there. Muting is the caller's job (src/audio).
import type { HapticsAdapter } from "./types.ts";

export interface HapticsEnv {
  navigator?: { vibrate?: (pattern: number) => boolean };
}

const TAP_MS = 10;

export function createHaptics(env: HapticsEnv = globalThis): HapticsAdapter {
  return {
    tap() {
      const nav = env.navigator;
      if (typeof nav?.vibrate !== "function") return;
      try {
        // Called on navigator itself: an unbound vibrate throws "Illegal invocation".
        nav.vibrate(TAP_MS);
      } catch {
        // Blocked (no user activation, permissions policy): haptics are a nicety.
      }
    },
  };
}
