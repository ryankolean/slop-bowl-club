// T45: the pure parts of video export (spec: Video export): the frame plan (0.5 s hook, 4 s of
// replay at 30 fps, 1.5 s end card) and the limited-range I420 conversion the upload check needs.
import { describe, expect, it } from "vitest";
import { i420Size, rgbaToI420 } from "../../src/share/video/i420.ts";
import { framePlan } from "../../src/share/video/plan.ts";

describe("video frame plan", () => {
  const count = (frames: ReturnType<typeof framePlan>, kind: string) =>
    frames.filter((f) => f.kind === kind).length;

  it("is 6 s at 30 fps: a 0.5 s hook, 4 s of replay and a 1.5 s end card", () => {
    const frames = framePlan(4, 30);
    expect(frames).toHaveLength(180);
    expect(count(frames, "hook")).toBe(15);
    expect(count(frames, "replay")).toBe(120);
    expect(count(frames, "end")).toBe(45);
    expect(frames[0]?.kind).toBe("hook");
    expect(frames.at(-1)?.kind).toBe("end");
  });

  it("seeks the replay one frame at a time from the empty bowl", () => {
    const times = framePlan(4, 30).flatMap((f) => (f.kind === "replay" ? [f.time] : []));
    expect(times[0]).toBe(0);
    for (let i = 1; i < times.length; i++) {
      expect((times[i] ?? 0) - (times[i - 1] ?? 0)).toBeCloseTo(1 / 30, 9);
    }
  });

  it("holds the finished bowl when the replay runs short, so the clip stays 6 s", () => {
    const frames = framePlan(2.5, 30);
    expect(frames).toHaveLength(180);
    expect(count(frames, "replay")).toBe(75);
    expect(count(frames, "hold")).toBe(45);
    expect(framePlan(0, 30).filter((f) => f.kind === "replay")).toHaveLength(0);
  });
});

describe("limited-range I420", () => {
  const solid = (r: number, g: number, b: number, w = 4, h = 2) => {
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) rgba.set([r, g, b, 255], i * 4);
    const out = new Uint8Array(i420Size(w, h));
    rgbaToI420(rgba, w, h, out);
    return { y: out[0], u: out[w * h], v: out[w * h + (w * h) / 4], size: out.length };
  };

  it("maps black and white to the 16 to 235 luma range with neutral chroma", () => {
    expect(solid(0, 0, 0)).toMatchObject({ y: 16, u: 128, v: 128 });
    expect(solid(255, 255, 255)).toMatchObject({ y: 235, u: 128, v: 128 });
  });

  it("uses BT.709 weights, so pure red leans to V and pure blue to U", () => {
    const red = solid(255, 0, 0);
    const blue = solid(0, 0, 255);
    expect(red.y).toBeLessThan(80);
    expect(red.v).toBeGreaterThan(200);
    expect(blue.u).toBeGreaterThan(200);
    expect(blue.y).toBeLessThan(40);
  });

  it("is 1.5 bytes per pixel", () => {
    expect(solid(1, 2, 3, 8, 4).size).toBe(48);
  });
});
