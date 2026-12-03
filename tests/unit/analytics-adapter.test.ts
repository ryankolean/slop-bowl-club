import { describe, expect, it, vi } from "vitest";
import { EVENT_NAMES, type EventName } from "../../src/contracts/constants.ts";
import { createAnalytics, type AnalyticsEnv } from "../../src/platform/analytics.ts";

function fakeEnv(sendBeacon: (url: string, data: Blob) => boolean = () => true) {
  const target = new EventTarget();
  const beacon = vi.fn(sendBeacon);
  const env: AnalyticsEnv = {
    addEventListener: target.addEventListener.bind(target),
    navigator: { sendBeacon: beacon },
  };
  const pagehide = () => target.dispatchEvent(new Event("pagehide"));
  return { env, beacon, pagehide };
}

async function sent(beacon: ReturnType<typeof fakeEnv>["beacon"], call = 0): Promise<unknown> {
  const blob = beacon.mock.calls[call]?.[1];
  if (!(blob instanceof Blob)) throw new Error("no beacon body");
  expect(blob.type).toBe("application/json");
  return JSON.parse(await blob.text());
}

describe("analytics adapter", () => {
  it("sends one beacon to /api/events on pagehide with each name once", async () => {
    const { env, beacon, pagehide } = fakeEnv();
    const a = createAnalytics(env);
    a.track("build_completed");
    a.track("share_link");
    a.track("build_completed");
    expect(beacon).not.toHaveBeenCalled();
    pagehide();
    expect(beacon).toHaveBeenCalledTimes(1);
    expect(beacon.mock.calls[0]?.[0]).toBe("/api/events");
    expect(await sent(beacon)).toEqual({ names: ["build_completed", "share_link"] });
  });

  it("sends nothing on pagehide when nothing was tracked", () => {
    const { env, beacon, pagehide } = fakeEnv();
    createAnalytics(env);
    pagehide();
    expect(beacon).not.toHaveBeenCalled();
  });

  it("ignores names off the client allowlist", async () => {
    const { env, beacon, pagehide } = fakeEnv();
    const a = createAnalytics(env);
    a.track("publish" as EventName);
    a.track("page_view" as EventName);
    a.track("video_saved");
    pagehide();
    expect(await sent(beacon)).toEqual({ names: ["video_saved"] });
  });

  it("never sends more than 20 names in a batch", async () => {
    const { env, beacon, pagehide } = fakeEnv();
    const a = createAnalytics(env);
    for (let i = 0; i < 30; i++) for (const n of EVENT_NAMES.client) a.track(n);
    pagehide();
    const body = (await sent(beacon)) as { names: string[] };
    expect(body.names.length).toBeGreaterThanOrEqual(1);
    expect(body.names.length).toBeLessThanOrEqual(20);
  });

  it("starts a fresh page view after a pagehide (back-forward cache restore)", async () => {
    const { env, beacon, pagehide } = fakeEnv();
    const a = createAnalytics(env);
    a.track("share_image");
    pagehide();
    pagehide();
    expect(beacon).toHaveBeenCalledTimes(1);
    a.track("share_image");
    pagehide();
    expect(beacon).toHaveBeenCalledTimes(2);
    expect(await sent(beacon, 1)).toEqual({ names: ["share_image"] });
  });

  it("stays silent when the beacon is refused or throws", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    for (const fn of [
      () => false,
      () => {
        throw new Error("blocked");
      },
    ]) {
      const { env, pagehide } = fakeEnv(fn);
      createAnalytics(env).track("image_saved");
      expect(pagehide).not.toThrow();
    }
    warn.mockRestore();
  });

  it("is a no-op without window events or sendBeacon", () => {
    for (const env of [{}, { navigator: {} }, { addEventListener: () => undefined }]) {
      const a = createAnalytics(env);
      expect(() => {
        for (const n of EVENT_NAMES.client) a.track(n);
      }).not.toThrow();
    }
  });
});
