// T71: the stand-in shape behind a portion or base shows only while its art is really missing.
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Base, PILE_FALLBACK_MS } from "../../src/art/layers.tsx";
import { getArt } from "../../src/art/placement.ts";

/** What the browser already holds for a URL, and every image asked for outside the page. */
let held: "loaded" | "loading" = "loading";
let asked: FakeImage[] = [];

class FakeImage extends EventTarget {
  src = "";
  constructor() {
    super();
    asked.push(this);
  }
  get complete() {
    return held === "loaded";
  }
  get naturalWidth() {
    return held === "loaded" ? 800 : 0;
  }
}

beforeEach(() => {
  held = "loading";
  asked = [];
  vi.useFakeTimers();
  vi.stubGlobal("Image", FakeImage);
  // jsdom loads no SVG images and has no getBBox, which is how the layer tells; this one "loads".
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 0, height: 0 }),
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(SVGElement.prototype, "getBBox");
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function draw() {
  const { container } = render(
    <svg>
      <Base clipId="c" half="full" art={getArt("rice-jasmine")} />
    </svg>,
  );
  const image = container.querySelector('[data-part="base-image"]');
  const oval = container.querySelector('[data-part="fallback"]');
  if (!image || !oval) throw new Error("no base drawn");
  if (!(image instanceof SVGElement)) throw new Error("not an SVG image");
  return { image, shown: () => oval.getAttribute("opacity") === "1" };
}

describe("the stand-in for slow art", () => {
  it("stays hidden when the art loaded before anyone listened", () => {
    const { image, shown } = draw();
    held = "loaded";
    vi.advanceTimersByTime(PILE_FALLBACK_MS);
    expect(shown()).toBe(false);
    expect(asked.map((i) => i.src)).toEqual([image.getAttribute("href")]);
  });

  it("clears when the browser only confirms the early load a moment later", () => {
    const { shown } = draw();
    vi.advanceTimersByTime(PILE_FALLBACK_MS);
    expect(shown()).toBe(true);
    asked[0]?.dispatchEvent(new Event("load"));
    expect(shown()).toBe(false);
  });

  it("shows for slow art and clears when it arrives", () => {
    const { image, shown } = draw();
    vi.advanceTimersByTime(PILE_FALLBACK_MS - 1);
    expect(shown()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(shown()).toBe(true);
    fireEvent.load(image);
    expect(shown()).toBe(false);
  });

  it("shows for failed art, and asks for nothing twice", () => {
    const { image, shown } = draw();
    fireEvent.error(image);
    vi.advanceTimersByTime(PILE_FALLBACK_MS * 2);
    expect(shown()).toBe(true);
    expect(asked).toHaveLength(0);
    // Browsers draw a broken-image icon, which must not sit on top of the stand-in.
    expect(image.style.visibility).toBe("hidden");
  });

  it("hides the broken image when the failure came before anyone listened", () => {
    const { image, shown } = draw();
    vi.advanceTimersByTime(PILE_FALLBACK_MS);
    expect(image.style.visibility).toBe("");
    asked[0]?.dispatchEvent(new Event("error"));
    expect(shown()).toBe(true);
    expect(image.style.visibility).toBe("hidden");
    fireEvent.load(image);
    expect(shown()).toBe(false);
    expect(image.style.visibility).toBe("");
  });

  it("asks for nothing when the art loads in time", () => {
    const { image, shown } = draw();
    fireEvent.load(image);
    vi.advanceTimersByTime(PILE_FALLBACK_MS * 2);
    expect(shown()).toBe(false);
    expect(asked).toHaveLength(0);
  });
});
