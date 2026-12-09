import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// jsdom has no FontFace and no document.fonts, so both are stubbed and the module is loaded fresh
// for each test (it registers the faces once per page).
class FakeFace {
  constructor(
    readonly family: string,
    readonly source: string,
    readonly descriptors: FontFaceDescriptors,
  ) {}
}

const added: FakeFace[] = [];

async function load(): Promise<typeof import("../../src/styles/fonts.ts")> {
  vi.resetModules();
  return import("../../src/styles/fonts.ts");
}

beforeEach(() => {
  added.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("FontFace", FakeFace);
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { add: (face: FakeFace) => added.push(face) },
  });
  vi.stubGlobal("requestIdleCallback", (run: () => void) => {
    run();
    return 0;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("brand fonts", () => {
  it("registers every weight once, as swap with the Latin range", async () => {
    const { addBrandFonts, fontUrl } = await load();
    addBrandFonts();
    addBrandFonts();
    expect(added.map((f) => f.descriptors.weight)).toEqual(["400", "500", "700", "800", "900"]);
    expect(added.every((f) => f.family === "M PLUS Rounded 1c")).toBe(true);
    expect(added.every((f) => f.descriptors.display === "swap")).toBe(true);
    expect(added[0]?.source).toBe(`url("${fontUrl(400)}") format("woff2")`);
  });

  it("waits until the loaded page settles before registering", async () => {
    const { loadBrandFonts } = await load();
    loadBrandFonts();
    expect(added).toHaveLength(0);
    // jsdom reports the document as complete, so the settle timer starts right away.
    vi.advanceTimersByTime(999);
    expect(added).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(added).toHaveLength(5);
  });
});
