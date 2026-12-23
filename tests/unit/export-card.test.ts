// T35: card text wrapping and photo inlining (spec: Sharing > Image cards, Export render). jsdom
// has no canvas, so wrapping is measured with a fake context: 10 px per character.
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderCard, wrap, type CardTheme } from "../../src/art/export/card.ts";
import { BOWL } from "../../src/art/types.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { COLOR } from "../../src/styles/tokens.ts";

const drawn = vi.hoisted(() => ({ layers: [] as string[], fills: [] as string[] }));
vi.mock("../../src/art/export/raster.ts", () => {
  // Every canvas call the card makes is accepted; only the full-size fills are noted.
  const ctx: Record<string, unknown> = {
    fillStyle: "",
    fillRect: () => drawn.fills.push(String(ctx["fillStyle"])),
    measureText: (s: string) => ({ width: s.length * 10 }),
  };
  for (const m of ["fillText", "beginPath", "roundRect", "fill", "stroke", "arc", "drawImage"])
    ctx[m] = () => undefined;
  return {
    exportCanvas: () => ({ canvas: {}, ctx }),
    drawSvgLayers: (_: unknown, layers: string[]) => {
      drawn.layers.push(...layers);
      return Promise.resolve();
    },
    nextTask: () => Promise.resolve(),
    canvasBlob: () => Promise.resolve(new Blob(["x"])),
  };
});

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

describe("card ground", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    drawn.layers.length = 0;
    drawn.fills.length = 0;
  });

  async function draw(kind: "story" | "square" | "preview", theme?: CardTheme) {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("x", { headers: { "content-type": "image/webp" } })),
    );
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        naturalWidth = 100;
        naturalHeight = 20;
        decode = () => Promise.resolve();
      },
    );
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { add: () => undefined, load: () => Promise.resolve([]), ready: Promise.resolve() },
    });
    const bowl = ARCHETYPES[0]?.bowl;
    if (!bowl) throw new Error("no archetype");
    await renderCard(kind, bowl, deriveBowl(bowl), theme);
  }

  it.each(["story", "square", "preview"] as const)(
    "draws the %s card's bowl on its table shadow, on plain cream",
    async (kind) => {
      await draw(kind);
      expect(drawn.fills).toEqual([COLOR.surface]);
      const [ground = "", ...rest] = drawn.layers;
      expect(ground).toContain('data-layer="surface"');
      expect(ground).toContain(`cx="${String(BOWL.shadow.cx)}" cy="${String(BOWL.shadow.cy)}"`);
      expect(ground).not.toMatch(/<image|mask/);
      expect(rest.join("")).not.toMatch(/data-layer="surface"/);
    },
  );

  it("keeps the video's end card on ink", async () => {
    await draw("story", "ink");
    expect(drawn.fills).toEqual([COLOR.ink]);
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
