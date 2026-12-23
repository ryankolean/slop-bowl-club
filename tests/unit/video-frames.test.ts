// T45: the parts of video export that need no browser (spec: Video export): the frame plan (0.5 s
// hook, 4 s of replay at 30 fps, 1.5 s end card), the limited-range I420 conversion the upload check
// needs, and what the frame drawer draws, in which order and under which clips (T70). jsdom has no
// canvas, so the drawer runs on a recording one; real pixels are checked in export-render.spec.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountExportBowl } from "../../src/art/export/dom.ts";
import { renderBowlSvg } from "../../src/art/export/svg.ts";
import { foodClipPath } from "../../src/art/geometry.ts";
import { drawOrder, spotLayout } from "../../src/art/placement.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { FrameDrawer } from "../../src/share/video/draw.ts";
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

const raster = vi.hoisted(() => ({ svgs: [] as string[] }));
vi.mock("../../src/art/export/raster.ts", async (original) => ({
  ...(await original<typeof import("../../src/art/export/raster.ts")>()),
  decodeSvg: (svg: string) => {
    raster.svgs.push(svg);
    return Promise.resolve({ part: "vectors" });
  },
}));

const BOWL: Bowl = {
  base: [
    { id: "rice-jasmine", portion: "regular" },
    { id: "quinoa", portion: "regular" },
  ],
  protein: [
    { id: "chicken-thigh", portion: "extra" },
    { id: "steak", portion: "regular" },
  ],
  veg: [
    { id: "broccoli", portion: "regular" },
    { id: "corn", portion: "regular" },
  ],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};

/**
 * Enough of DOMMatrix to add up the moves of nested groups. jsdom does not parse an SVG transform, so
 * only one a test sets by hand (`moveBy`) counts.
 */
class FakeMatrix {
  readonly e: number;
  readonly f: number;
  constructor([, , , , e = 0, f = 0]: number[] = []) {
    this.e = e;
    this.f = f;
  }
  translate() {
    return this;
  }
  scale() {
    return this;
  }
  multiply(m: FakeMatrix) {
    return new FakeMatrix([1, 0, 0, 1, this.e + m.e, this.f + m.f]);
  }
}

function moveBy(el: Element | null, e: number, f: number) {
  if (!el) throw new Error("nothing to move");
  const matrix = { a: 1, b: 0, c: 0, d: 1, e, f };
  const baseVal = { numberOfItems: 1, consolidate: () => ({ matrix }) };
  Object.defineProperty(el, "transform", { value: { baseVal } });
}

class FakePath {
  constructor(public d = "") {}
  ellipse() {
    return undefined;
  }
  arc() {
    return undefined;
  }
  rect(x: number, _y: number, w: number) {
    this.d += `${String(x)} to ${String(x + w)}`;
  }
}

type Draw = { image: string; clips: string[]; alpha: number; at: [number, number] };

/** A context that notes each image it draws with the clips, opacity and position in force then. */
function recorder(draws: Draw[]) {
  let clips: string[] = [];
  const stack: string[][] = [];
  const none = () => undefined;
  let at: [number, number] = [0, 0];
  const ctx = {
    globalAlpha: 1,
    save: () => stack.push(clips),
    restore: () => {
      clips = stack.pop() ?? [];
    },
    clip: (path?: FakePath) => {
      if (path) clips = [...clips, path.d];
    },
    drawImage: (img: { part: string }) =>
      draws.push({ image: img.part, clips, alpha: ctx.globalAlpha, at }),
    beginPath: none,
    rect: none,
    setTransform: (m: unknown) => {
      if (m instanceof FakeMatrix) at = [m.e, m.f];
    },
    fill: none,
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

describe("the video frame drawer", () => {
  let copy: ReturnType<typeof mountExportBowl>;
  /** The art each named image shows. */
  const art = new Map<string, string | null>();

  beforeEach(() => {
    vi.stubGlobal("DOMMatrix", FakeMatrix);
    vi.stubGlobal("Path2D", FakePath);
    raster.svgs.length = 0;
    copy = mountExportBowl(renderBowlSvg(BOWL, deriveBowl(BOWL), { size: 1000, images: "href" }));
    // Each image gets its own name, so a draw can be traced back to its layer and part. A strip over
    // the seam is a group of two, the left base's half first.
    for (const el of copy.root.querySelectorAll("image")) {
      const layer = el.closest("[data-layer]")?.getAttribute("data-layer") ?? "";
      const half = el.previousElementSibling ? "right" : "left";
      const inStrip = el.parentElement?.getAttribute("data-part") === "front";
      const part = inStrip ? `front-${half}` : (el.getAttribute("data-part") ?? "photo");
      art.set(`${layer}/${part}`, el.getAttribute("href"));
      el.setAttribute("href", `${layer}/${part}`);
    }
  });

  afterEach(() => {
    copy.remove();
    vi.unstubAllGlobals();
  });

  /** Pick 0 is an Extra beside the seam, so its strip shows both bases; the others show one. */
  const SEAM_STRIP = ["wedge-0/front-left", "wedge-0/front-right"];
  const TOPPINGS = drawOrder(spotLayout(4)).flatMap((n) => [
    `wedge-${String(n)}/portion-image`,
    ...(n === 0 ? SEAM_STRIP : [`wedge-${String(n)}/front`]),
  ]);
  const seamStrip = () => copy.root.querySelector('[data-layer="wedge-0"] [data-part="front"]');

  async function frame(): Promise<Draw[]> {
    const draws: Draw[] = [];
    const images = new Map(
      [...copy.root.querySelectorAll("image")].map((el) => {
        const part = el.getAttribute("href") ?? "";
        return [part, { part, naturalWidth: 10, naturalHeight: 10 }] as const;
      }),
    ) as unknown as Map<string, HTMLImageElement>;
    await new FrameDrawer(copy.root, images).draw(recorder(draws), { x: 0, y: 0, w: 936, h: 936 });
    return draws;
  }

  it("draws the bowl, the bases, then each topping and its strip back to front", async () => {
    expect((await frame()).map((d) => d.image)).toEqual([
      "bowl/photo",
      "floor-0/base-image",
      "floor-1/base-image",
      ...TOPPINGS,
      "vectors",
    ]);
  });

  it("keeps every base, topping and strip behind the bowl's front lip, but not the bowl", async () => {
    const draws = await frame();
    const food = draws.filter((d) => /^(floor|wedge)-/.test(d.image));
    expect(food.map((d) => d.image)).toEqual([
      "floor-0/base-image",
      "floor-1/base-image",
      ...TOPPINGS,
    ]);
    for (const d of food) expect(d.clips, d.image).toContain(foodClipPath());
    expect(draws.find((d) => d.image === "bowl/photo")?.clips).toEqual([]);
  });

  it("parts two bases at the middle of their soft seam", async () => {
    const draws = await frame();
    const right = draws.find((d) => d.image === "floor-1/base-image");
    expect(right?.clips).toContain("500 to 1000");
  });

  it("draws each half of a strip over the seam from its own base, clipped to the strip and at the seam", async () => {
    const draws = await frame();
    const half = (name: string) => draws.find((d) => d.image === `wedge-0/front-${name}`);
    const id = /#([^)]+)/.exec(seamStrip()?.getAttribute("clip-path") ?? "")?.[1] ?? "";
    const outline = copy.root.querySelector(`clipPath[id="${id}"] path`)?.getAttribute("d");
    expect(outline).toMatch(/^M/);
    // The left half runs on under the right one, as the bases do.
    expect(half("left")?.clips).toEqual([foodClipPath(), outline, "0 to 502"]);
    expect(half("right")?.clips).toEqual([foodClipPath(), outline, "500 to 1000"]);
    expect(art.get("wedge-0/front-left")).toBe(art.get("floor-0/base-image"));
    expect(art.get("wedge-0/front-right")).toBe(art.get("floor-1/base-image"));
    expect(art.get("floor-0/base-image")).not.toBe(art.get("floor-1/base-image"));
  });

  it("gives both halves the strip's opacity and the moves of the groups around them", async () => {
    const strip = seamStrip();
    strip?.setAttribute("style", "opacity: 0.4");
    moveBy(copy.root.querySelector('[data-layer="wedge-0"] [data-part="spot"]'), 300, 200);
    moveBy(strip, 7, 5);
    for (const image of strip?.children ?? []) moveBy(image, -300, -200);
    const halves = (await frame()).filter((d) => SEAM_STRIP.includes(d.image));
    expect(halves.map((d) => [d.image, d.alpha, d.at])).toEqual(
      SEAM_STRIP.map((name) => [name, 0.4, [7, 5]]),
    );
    strip?.setAttribute("style", "opacity: 0");
    const drawn = (await frame()).map((d) => d.image);
    for (const name of SEAM_STRIP) expect(drawn).not.toContain(name);
  });

  it("never holds a stand-in color shape: the copy is drawn from decoded art alone", () => {
    expect(copy.root.querySelectorAll('[data-part="base-image"]')).toHaveLength(2);
    expect(copy.root.querySelectorAll('[data-part="fallback"]')).toHaveLength(0);
  });

  it("clips the sauce with the food and leaves the steam free", async () => {
    await frame();
    const doc = new DOMParser().parseFromString(raster.svgs[0] ?? "", "image/svg+xml");
    const food = doc.querySelector('[data-layer="sauce-0"]')?.closest("[clip-path]");
    const id = /#([^)]+)/.exec(food?.getAttribute("clip-path") ?? "")?.[1];
    expect(doc.querySelector(`clipPath[id="${id ?? ""}"] path`)?.getAttribute("d")).toBe(
      foodClipPath(),
    );
    const steam = doc.querySelector('[data-layer="steam"]');
    expect(steam).not.toBeNull();
    expect(steam?.closest("[clip-path]")).toBeNull();
  });

  it("leaves out a strip that is held until its base lands, as the live bowl does", async () => {
    const held = [
      { strip: seamStrip(), images: SEAM_STRIP },
      {
        strip: copy.root.querySelector('[data-layer="wedge-1"] [data-part="front"]'),
        images: ["wedge-1/front"],
      },
    ];
    for (const { strip, images } of held) {
      strip?.setAttribute("visibility", "hidden");
      const without = (await frame()).map((d) => d.image);
      for (const name of images) expect(without).not.toContain(name);
      expect(without).toContain("wedge-0/portion-image");
      strip?.removeAttribute("visibility");
      expect((await frame()).map((d) => d.image)).toEqual(expect.arrayContaining(images));
    }
  });

  it("has no fade for a masked photo: the only one was the cloth under the old bowl", () => {
    expect(Object.getOwnPropertyNames(FrameDrawer.prototype)).not.toContain("fadeFor");
    expect(Object.getOwnPropertyNames(FrameDrawer.prototype)).not.toContain("fadedImage");
  });
});
