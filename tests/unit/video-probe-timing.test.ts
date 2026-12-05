// T21b (SUMMIT-540): the H.264 encoder probe must not run at module load. The module loads with the
// Build chunk, before React renders, and `VideoEncoder.isConfigSupported` cost about 65 ms of main
// thread at 4x CPU there, delaying the shared-link Reveal's first paint. It runs after the first
// frame, in idle time; Save video stays hidden until it answers, as before.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let frames: FrameRequestCallback[] = [];
let idles: IdleRequestCallback[] = [];
const isConfigSupported = vi.fn(() => Promise.resolve({ supported: true }));

function runFrame(): void {
  const due = frames;
  frames = [];
  for (const cb of due) cb(performance.now());
}

function runIdle(): void {
  const due = idles;
  idles = [];
  for (const cb of due) cb({ didTimeout: false, timeRemaining: () => 50 });
}

async function flush(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

beforeEach(() => {
  vi.resetModules();
  frames = [];
  idles = [];
  isConfigSupported.mockClear();
  const encoder = Object.assign(function VideoEncoder() {}, { isConfigSupported });
  vi.stubGlobal("VideoEncoder", encoder);
  vi.stubGlobal("VideoFrame", function VideoFrame() {});
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal("requestIdleCallback", (cb: IdleRequestCallback) => idles.push(cb));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the video encoder probe", () => {
  it("does not run when the module loads, only after the first frame and an idle slot", async () => {
    const video = await import("../../src/share/video/index.ts");
    expect(isConfigSupported).not.toHaveBeenCalled();
    runFrame();
    expect(isConfigSupported).not.toHaveBeenCalled();
    expect(video.canExportVideo()).toBe(false);
    runIdle();
    await flush();
    expect(isConfigSupported).toHaveBeenCalled();
    expect(video.canExportVideo()).toBe(true);
  });

  it("runs on a timer where the browser has no idle callback", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", undefined);
    const video = await import("../../src/share/video/index.ts");
    runFrame();
    expect(isConfigSupported).not.toHaveBeenCalled();
    await vi.runAllTimersAsync();
    expect(isConfigSupported).toHaveBeenCalled();
    expect(video.canExportVideo()).toBe(true);
    vi.useRealTimers();
  });
});
