// T35: card text wrapping and photo inlining (spec: Sharing > Image cards, Export render). jsdom
// has no canvas, so wrapping is measured with a fake context: 10 px per character.
import { afterEach, describe, expect, it, vi } from "vitest";
import { wrap } from "../../src/art/export/card.ts";

const ctx = {
  measureText: (s: string) => ({ width: s.length * 10 }),
} as unknown as CanvasRenderingContext2D;

describe("card text wrap", () => {
  it("keeps each macro label whole and its wide gap", () => {
    const lines = wrap(ctx, ["520 kcal", "P 40 g", "C 50 g", "F 20 g"], "   ", 200, 2);
    expect(lines).toEqual(["520 kcal   P 40 g", "C 50 g   F 20 g"]);
  });

  it("ends the last allowed line in an ellipsis when words are left over", () => {
    const lines = wrap(ctx, "one two three four five six".split(" "), " ", 90, 2);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("one two");
    expect(lines[1]?.endsWith("…")).toBe(true);
    for (const l of lines) expect(l.length * 10).toBeLessThanOrEqual(90);
  });

  it("cuts a single word wider than the column instead of drawing past it", () => {
    const lines = wrap(ctx, ["Supercalifragilistic", "bowl"], " ", 100, 2);
    expect(lines[0]?.endsWith("…")).toBe(true);
    for (const l of lines) expect(l.length * 10).toBeLessThanOrEqual(100);
  });
});

describe("inlineImages", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("turns each photo into a data URI and fetches it once", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(new Response("x", { headers: { "content-type": "image/webp" } })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { inlineImages } = await import("../../src/art/export/images.ts");
    const a = await inlineImages(["/a.webp", "data:image/svg+xml,y"]);
    await inlineImages(["/a.webp"]);
    expect(a["/a.webp"]).toMatch(/^data:image\/webp;base64,/);
    expect(a["data:image/svg+xml,y"]).toBe("data:image/svg+xml,y");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a page served in place of a missing photo, so the card can offer Retry", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("<html>", { headers: { "content-type": "text/html" } })),
    );
    const { inlineImages } = await import("../../src/art/export/images.ts");
    await expect(inlineImages(["/gone.webp"])).rejects.toThrow(/not an image/);
  });

  it("rejects a failed fetch and tries again next time", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response("x", { headers: { "content-type": "image/webp" } }));
    vi.stubGlobal("fetch", fetchMock);
    const { inlineImages } = await import("../../src/art/export/images.ts");
    await expect(inlineImages(["/b.webp"])).rejects.toThrow(/404/);
    await expect(inlineImages(["/b.webp"])).resolves.toHaveProperty("/b.webp");
  });
});
