// T21b (SUMMIT-540): grid photos wait for the bowl. The bowl photo is the builder's largest paint;
// lazy card photos laid out in the same frame shared the network with it and finished first, which
// mobile Lighthouse counts against LCP. A hidden lazy image never starts loading, so a card keeps
// its photo hidden (behind the same shimmer) until the bowl's own art has decoded and painted.
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IngredientCardProps } from "../../src/contracts/ui";
import { ingredientById } from "../../src/data";

type Mounted = { host: HTMLElement; unmount: () => void };

// Fresh modules per test: the gate is page-wide state that opens once and stays open.
async function mountCard(): Promise<Mounted> {
  vi.resetModules();
  const { createElement } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { IngredientCard } = await import("../../src/components/IngredientCard");
  const ingredient = ingredientById("tofu");
  if (!ingredient) throw new Error("no tofu");
  const props: IngredientCardProps = {
    ingredient,
    pick: null,
    grams: 160,
    filtered: false,
    rejection: null,
    onToggle: vi.fn(),
    onPortion: vi.fn(),
  };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => {
    root.render(createElement(IngredientCard, props));
  });
  return {
    host,
    unmount: () => {
      act(() => {
        root.unmount();
      });
    },
  };
}

function photo(host: HTMLElement): HTMLImageElement {
  const el = host.querySelector<HTMLImageElement>('[data-testid="card-tofu-img"]');
  if (!el) throw new Error("missing card-tofu-img");
  return el;
}

let frames: FrameRequestCallback[] = [];
let decodes: { src: string; resolve: () => void }[] = [];

function runFrame(): void {
  const due = frames;
  frames = [];
  for (const cb of due) cb(performance.now());
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("card photos wait for the bowl", () => {
  let mounted: Mounted | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    frames = [];
    decodes = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      frames.push(cb);
      return frames.length;
    });
    // jsdom has no img.decode(); a browser resolves it once the image is ready to paint.
    Object.defineProperty(HTMLImageElement.prototype, "decode", {
      configurable: true,
      writable: true,
      value: function (this: HTMLImageElement) {
        return new Promise<void>((resolve) => decodes.push({ src: this.src, resolve }));
      },
    });
  });

  afterEach(() => {
    mounted?.unmount();
    mounted = null;
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    document.body.replaceChildren();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("keeps the photo hidden, with its src and shimmer, until the bowl art has painted", async () => {
    mounted = await mountCard();
    const img = photo(mounted.host);
    expect(img.hidden).toBe(true);
    expect(img.getAttribute("src")).toBeTruthy();
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(mounted.host.querySelector('[data-testid="card-tofu"]')?.getAttribute("data-art")).toBe(
      "loading",
    );

    // It waits on the bowl's own art: the bowl photo and its linen.
    expect(decodes.map((d) => d.src).join(" ")).toMatch(/bowl/);
    expect(decodes.map((d) => d.src).join(" ")).toMatch(/linen/);
    for (const d of decodes) d.resolve();
    await flush();
    expect(photo(mounted.host).hidden).toBe(true);

    // Decoded is not painted. jsdom has no LCP entries, so this is the fallback: two frames, then a
    // short settle for the bowl's frame to reach the screen.
    runFrame();
    await flush();
    runFrame();
    await flush();
    expect(photo(mounted.host).hidden).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(249);
    });
    expect(photo(mounted.host).hidden).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(photo(mounted.host).hidden).toBe(false);
  });

  it("opens on the first largest paint after the cards mount, where the browser reports it", async () => {
    let report: ((entries: { startTime: number }[]) => void) | null = null;
    class FakeObserver {
      static supportedEntryTypes = ["largest-contentful-paint"];
      constructor(cb: (list: { getEntries: () => { startTime: number }[] }) => void) {
        report = (entries) => {
          cb({ getEntries: () => entries });
        };
      }
      observe(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal("PerformanceObserver", FakeObserver);
    mounted = await mountCard();
    for (const d of decodes) d.resolve();
    await flush();
    // A paint from before the cards mounted is not the bowl's.
    await act(async () => {
      report?.([{ startTime: -1 }]);
      await Promise.resolve();
    });
    expect(photo(mounted.host).hidden).toBe(true);
    await act(async () => {
      report?.([{ startTime: performance.now() }]);
      await Promise.resolve();
    });
    expect(photo(mounted.host).hidden).toBe(false);
  });

  it("opens anyway after the cap when the bowl art never decodes", async () => {
    mounted = await mountCard();
    expect(photo(mounted.host).hidden).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(photo(mounted.host).hidden).toBe(false);
  });
});
