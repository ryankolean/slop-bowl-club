import { FORM_SOUND } from "../contracts/constants.ts";
import type { SoundName } from "../contracts/domain.ts";
import type { Platform } from "../platform/types.ts";

export type PickForm = keyof typeof FORM_SOUND;

export interface Feedback {
  // A pick: the form's sound plus a haptic tap.
  pick(form: PickForm): void;
  // A signature beat (meter pop, "Named it!" stamp, name slam) or an error: sound only.
  beat(name: SoundName): void;
  // Flips the sound toggle and returns true when sound is now on.
  toggle(): boolean;
}

// Haptics follow the sound toggle (spec, Sound), so both are gated on audio.muted() here.
export function createFeedback(p: Pick<Platform, "audio" | "haptics">): Feedback {
  return {
    pick(form) {
      if (p.audio.muted()) return;
      p.audio.play(FORM_SOUND[form]);
      p.haptics.tap();
    },
    beat(name) {
      if (p.audio.muted()) return;
      p.audio.play(name);
    },
    toggle() {
      const on = p.audio.muted();
      p.audio.setMuted(!on);
      return on;
    },
  };
}
