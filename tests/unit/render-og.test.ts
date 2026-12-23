// @vitest-environment node
// T37: the build-time renders (spec: Sharing > Link previews, "Archetype images are seeded"). They
// run in plain Node with resvg: the 12 archetype previews, the 8 fallbacks and the default OG.
import { beforeAll, describe, expect, it } from "vitest";
import { Resvg } from "@resvg/resvg-js";
import { DENY_KEYS, fallbackKey } from "../../src/contracts/api.ts";
import { PREVIEW, PROTEIN_FAMILIES } from "../../src/contracts/constants.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { ART_VERSION } from "../../src/art/version.ts";
import { BOWL } from "../../src/art/types.ts";
import { COLOR } from "../../src/styles/tokens.ts";
import { encodePng } from "../../scripts/render/images.mjs";
import { measureText } from "../../scripts/render/text.mjs";
import { renderDefaultOgImage, renderOgImage, seedImages } from "../../scripts/render/og.mjs";

const SLOW = 120_000;

/** Width and height from a JPEG's start-of-frame segment. */
function jpegSize(bytes: Uint8Array): { w: number; h: number } {
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) throw new Error("not a JPEG marker");
    const marker = bytes[i + 1] ?? 0;
    const len = ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0);
    if (marker >= 0xc0 && marker <= 0xc2) {
      const h = ((bytes[i + 5] ?? 0) << 8) | (bytes[i + 6] ?? 0);
      const w = ((bytes[i + 7] ?? 0) << 8) | (bytes[i + 8] ?? 0);
      return { w, h };
    }
    i += 2 + len;
  }
  throw new Error("no start-of-frame");
}

function expectPreviewJpeg(bytes: Uint8Array) {
  expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xff, 0xd8, 0xff]);
  expect(jpegSize(bytes)).toEqual({ w: PREVIEW.w, h: PREVIEW.h });
  expect(bytes.byteLength).toBeLessThanOrEqual(PREVIEW.maxBytes);
}

describe("build-time renders", () => {
  let images: { key: string; body: Uint8Array }[] = [];
  beforeAll(async () => {
    images = await seedImages();
  }, SLOW);
  const fallbacks = [...PROTEIN_FAMILIES, "generic" as const].map((f) =>
    fallbackKey(ART_VERSION, f),
  );

  it("seeds every archetype's link preview as a 1200x630 JPEG under the upload cap", () => {
    const deny = [...DENY_KEYS(ART_VERSION)];
    expect(deny).toHaveLength(ARCHETYPES.length);
    for (const key of deny)
      expectPreviewJpeg(images.find((i) => i.key === key)?.body ?? new Uint8Array());
  });

  it("seeds a fallback for every protein family plus a generic one", () => {
    expect(fallbacks).toHaveLength(8);
    for (const key of fallbacks)
      expectPreviewJpeg(images.find((i) => i.key === key)?.body ?? new Uint8Array());
  });

  it("seeds only archetype and fallback keys, 20 in all", () => {
    expect(images.map((i) => i.key).sort()).toEqual(
      [...DENY_KEYS(ART_VERSION), ...fallbacks].sort(),
    );
  });

  it(
    "renders an archetype page's OG image with the archetype's own title",
    async () => {
      const a = ARCHETYPES[1];
      if (!a) throw new Error("no archetype");
      const titled = await renderOgImage(a.bowl, { title: a.name });
      expectPreviewJpeg(titled);
      expect(Buffer.compare(titled, await renderOgImage(a.bowl))).not.toBe(0);
    },
    SLOW,
  );

  it(
    "renders the home page's default OG image as a 1200x630 PNG",
    async () => {
      const png = await renderDefaultOgImage();
      expect([...png.subarray(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
      const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
      expect({ w: view.getUint32(16), h: view.getUint32(20) }).toEqual({ w: 1200, h: 630 });
    },
    SLOW,
  );

  it(
    "stands the bowl on its table shadow, on plain cream with no cloth",
    async () => {
      const uri = `data:image/png;base64,${Buffer.from(await renderDefaultOgImage()).toString("base64")}`;
      const img = new Resvg(
        `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><image href="${uri}" width="1200" height="630"/></svg>`,
      ).render();
      const px = img.pixels;
      // The preview card's bowl box is 570 px at (30, 30).
      const at = (x: number, y: number) => {
        const i = (Math.round(30 + y * 0.57) * img.width + Math.round(30 + x * 0.57)) * 4;
        return [px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0];
      };
      const cream = [1, 3, 5].map((i) => parseInt(COLOR.surface.slice(i, i + 2), 16));
      for (const [x, y] of [
        [10, 10],
        [990, 10],
        [20, 700],
        [980, 700],
        [500, 990],
      ] as const)
        expect(at(x, y), `${String(x)}, ${String(y)}`).toEqual(cream);
      const { cx, cy, rx } = BOWL.shadow;
      const shade = at(cx + rx * 0.9, cy);
      shade.forEach((v, i) => {
        expect(v).toBeLessThan((cream[i] ?? 0) - 5);
      });
    },
    SLOW,
  );

  it("finds a font, so the card text is drawn rather than dropped", () => {
    expect(
      measureText("Slop Bowl Club", { size: 54, weight: 800, family: "display" }),
    ).toBeGreaterThan(200);
    const short = measureText("Slop", { size: 26, weight: 400, family: "body" });
    expect(short).toBeGreaterThan(0);
    expect(measureText("Slop Slop", { size: 26, weight: 400, family: "body" })).toBeGreaterThan(
      short,
    );
  });

  it("measures runs of spaces as drawn, so the macro line wraps before it overflows", () => {
    const font = { size: 32, weight: 700, family: "body" } as const;
    expect(measureText("P 47 g   C 62 g", font)).toBeGreaterThan(
      measureText("P 47 g C 62 g", font) + 10,
    );
  });

  it("encodes RGBA pixels as a PNG that resvg decodes to the same colors", () => {
    const rgba = new Uint8Array([255, 0, 0, 255, 0, 0, 255, 255]);
    const uri = `data:image/png;base64,${Buffer.from(encodePng(rgba, 2, 1)).toString("base64")}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2" height="1"><image href="${uri}" width="2" height="1"/></svg>`;
    const px = new Resvg(svg).render().pixels;
    expect([...px.subarray(0, 8)]).toEqual([...rgba]);
  });
});
