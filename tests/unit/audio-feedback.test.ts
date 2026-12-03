import { describe, expect, it, vi } from "vitest";
import { SOUND_CREDITS } from "../../src/audio/credits.ts";
import { createFeedback } from "../../src/audio/feedback.ts";
import { unlockOnFirstGesture } from "../../src/audio/unlock.ts";
import type { AudioAdapter, HapticsAdapter } from "../../src/platform/types.ts";

function fakes(muted = false) {
  let m = muted;
  const audio = {
    unlock: vi.fn(() => Promise.resolve()),
    play: vi.fn(),
    muted: () => m,
    setMuted: vi.fn((v: boolean) => {
      m = v;
    }),
  } satisfies AudioAdapter;
  const haptics = { tap: vi.fn() } satisfies HapticsAdapter;
  return { audio, haptics };
}

describe("first-gesture unlock", () => {
  it("unlocks audio on a gesture, not before, and stops listening when disposed", () => {
    const { audio } = fakes();
    const target = new EventTarget();
    const dispose = unlockOnFirstGesture(audio, target);
    expect(audio.unlock).not.toHaveBeenCalled();
    target.dispatchEvent(new Event("pointerup"));
    expect(audio.unlock).toHaveBeenCalledTimes(1);
    target.dispatchEvent(new Event("keydown"));
    target.dispatchEvent(new Event("touchend"));
    expect(audio.unlock).toHaveBeenCalledTimes(3);
    dispose();
    target.dispatchEvent(new Event("pointerup"));
    expect(audio.unlock).toHaveBeenCalledTimes(3);
  });

  it("swallows a failed unlock", async () => {
    const { audio } = fakes();
    audio.unlock.mockImplementation(() => Promise.reject(new Error("not allowed")));
    const target = new EventTarget();
    unlockOnFirstGesture(audio, target);
    expect(() => target.dispatchEvent(new Event("keydown"))).not.toThrow();
    await Promise.resolve();
  });
});

describe("pick feedback", () => {
  it("plays the form's sound from FORM_SOUND and taps haptics", () => {
    const p = fakes();
    const fb = createFeedback(p);
    fb.pick("chunk");
    fb.pick("dollop");
    expect(p.audio.play.mock.calls).toEqual([["thud"], ["squelch"]]);
    expect(p.haptics.tap).toHaveBeenCalledTimes(2);
  });

  it("keeps sound and haptics quiet while muted (haptics follow the sound toggle)", () => {
    const p = fakes(true);
    const fb = createFeedback(p);
    fb.pick("grain");
    fb.beat("pop");
    expect(p.audio.play).not.toHaveBeenCalled();
    expect(p.haptics.tap).not.toHaveBeenCalled();
  });

  it("plays signature beats without haptics", () => {
    const p = fakes();
    createFeedback(p).beat("slam");
    expect(p.audio.play).toHaveBeenCalledWith("slam");
    expect(p.haptics.tap).not.toHaveBeenCalled();
  });

  it("toggles sound and reports whether it is now on", () => {
    const p = fakes();
    const fb = createFeedback(p);
    expect(fb.toggle()).toBe(false);
    expect(p.audio.setMuted).toHaveBeenLastCalledWith(true);
    expect(fb.toggle()).toBe(true);
    expect(p.audio.setMuted).toHaveBeenLastCalledWith(false);
  });
});

describe("sound credits", () => {
  it("records that every sound is synthesized in code, with no third-party license", () => {
    expect(SOUND_CREDITS.license).toMatch(/original work/i);
    expect(SOUND_CREDITS.source).toMatch(/Web Audio/);
  });
});
