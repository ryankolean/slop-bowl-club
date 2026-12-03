import type { AudioAdapter } from "../platform/types.ts";

// Events that grant user activation, so AudioContext.resume() is allowed (touchend for iOS).
const GESTURES = ["pointerup", "keydown", "touchend"] as const;

// Listeners stay attached: unlock() is cheap once running, and later gestures resume a context
// that iOS suspended after an interruption or that a non-activating key (Esc) failed to start.
export function unlockOnFirstGesture(
  audio: AudioAdapter,
  target: EventTarget = window,
): () => void {
  const onGesture = () => {
    audio.unlock().catch(() => undefined);
  };
  for (const type of GESTURES) target.addEventListener(type, onGesture, { passive: true });
  return () => {
    for (const type of GESTURES) target.removeEventListener(type, onGesture);
  };
}
