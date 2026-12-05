// T36a (SUMMIT-539): the Reveal's card warm-up fetches and decodes every bowl photo, so it must not
// start while the shared-link replay is still playing (spec: 60 fps, no image decodes during an
// entrance). It waits for the replay to finish, then for idle time.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bowl, DerivedBowl } from "../../src/contracts/domain";

const warmCards = vi.fn(() => Promise.resolve());
vi.mock("../../src/share/cards.ts", () => ({ warmCards }));
vi.mock("../../src/share/upload.ts", () => ({ uploadPreview: vi.fn(() => Promise.resolve()) }));

const { AFTER_INTRO_MS, schedulePreviewUpload } = await import("../../src/share/index.ts");
const { finishAll, play } = await import("../../src/motion/registry.ts");
const { gsap } = await import("../../src/motion/gsap.ts");

const bowl: Bowl = { base: [], protein: [], veg: [], sauces: [] };
const derived = {} as DerivedBowl;

/** A replay as RevealView starts it: one timeline under the registry's "replay" key. */
function startReplay() {
  const tl = gsap.timeline().to({ x: 0 }, { x: 1, duration: 4 });
  play("replay", tl);
  return tl;
}

describe("schedulePreviewUpload and the replay", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    warmCards.mockClear();
    finishAll();
  });
  afterEach(() => {
    finishAll();
    vi.useRealTimers();
  });

  it("does not warm the cards while the replay is still running", () => {
    const tl = startReplay();
    schedulePreviewUpload("code-a", bowl, derived);
    vi.advanceTimersByTime(AFTER_INTRO_MS + 2500);
    expect(tl.progress()).toBeLessThan(1);
    expect(warmCards).not.toHaveBeenCalled();
  });

  it("warms the cards once the replay ends", () => {
    const tl = startReplay();
    schedulePreviewUpload("code-b", bowl, derived);
    vi.advanceTimersByTime(AFTER_INTRO_MS);
    tl.progress(1);
    vi.advanceTimersByTime(2500);
    expect(warmCards).toHaveBeenCalledTimes(1);
    expect(warmCards).toHaveBeenCalledWith("code-b", bowl, derived);
  });

  it("warms the cards once a tap finishes the replay early", () => {
    const tl = startReplay();
    schedulePreviewUpload("code-c", bowl, derived);
    vi.advanceTimersByTime(AFTER_INTRO_MS + 100);
    expect(warmCards).not.toHaveBeenCalled();
    // RevealView's pointer-down handler and its unmount cleanup both jump the replay to its end.
    tl.progress(1);
    vi.advanceTimersByTime(2500);
    expect(warmCards).toHaveBeenCalledTimes(1);
  });

  it("warms the cards once a navigation finishes all motion", () => {
    startReplay();
    schedulePreviewUpload("code-d", bowl, derived);
    vi.advanceTimersByTime(AFTER_INTRO_MS + 100);
    finishAll();
    vi.advanceTimersByTime(2500);
    expect(warmCards).toHaveBeenCalledTimes(1);
  });

  it("warms the cards once a replay is killed before it ends", () => {
    const tl = startReplay();
    schedulePreviewUpload("code-k", bowl, derived);
    vi.advanceTimersByTime(AFTER_INTRO_MS + 100);
    tl.kill();
    vi.advanceTimersByTime(2500);
    expect(warmCards).toHaveBeenCalledTimes(1);
  });

  it("still waits for the intro when there is no replay", () => {
    schedulePreviewUpload("code-e", bowl, derived);
    vi.advanceTimersByTime(AFTER_INTRO_MS - 1);
    expect(warmCards).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2500);
    expect(warmCards).toHaveBeenCalledTimes(1);
  });

  it("still waits for the intro when the replay ended before it", () => {
    const tl = startReplay();
    schedulePreviewUpload("code-f", bowl, derived);
    tl.progress(1);
    vi.advanceTimersByTime(AFTER_INTRO_MS - 1);
    expect(warmCards).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2500);
    expect(warmCards).toHaveBeenCalledTimes(1);
  });

  it("skips the work of a Reveal replaced before the replay ended", () => {
    const tl = startReplay();
    schedulePreviewUpload("code-old", bowl, derived);
    schedulePreviewUpload("code-new", bowl, derived);
    vi.advanceTimersByTime(AFTER_INTRO_MS);
    tl.progress(1);
    vi.advanceTimersByTime(2500);
    expect(warmCards).toHaveBeenCalledTimes(1);
    expect(warmCards).toHaveBeenCalledWith("code-new", bowl, derived);
  });
});
