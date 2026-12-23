// T39, T71: a row's bowl. Near the viewport it is the painted bowl from 1x art; until then, and while
// that art loads, a few vector nodes at the same camera (W11).
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getArt } from "../../src/art/placement.ts";
import { RING } from "../../src/art/types.ts";
import { MyBowls } from "../../src/components/MyBowls/index.ts";
import { BowlThumb } from "../../src/components/MyBowls/BowlThumb.tsx";
import type { Bowl, SavedBowl } from "../../src/contracts/domain.ts";
import { ARCHETYPES, INGREDIENTS } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";

const noop = () => undefined;
const PAINTED = '[data-bowl="painted"]';
const VECTOR = '[data-bowl="vector"]';

/** An IntersectionObserver the test drives: nothing is near until `see` says so. */
class FakeObserver {
  static live: FakeObserver[] = [];
  static made = 0;
  readonly targets = new Set<Element>();
  constructor(
    private readonly notify: (entries: { target: Element; isIntersecting: boolean }[]) => void,
    readonly options: { root?: Element | null; rootMargin?: string } = {},
  ) {
    FakeObserver.live.push(this);
    FakeObserver.made += 1;
  }
  observe(el: Element) {
    this.targets.add(el);
  }
  unobserve(el: Element) {
    this.targets.delete(el);
  }
  disconnect() {
    this.targets.clear();
    FakeObserver.live = FakeObserver.live.filter((o) => o !== this);
  }
  see(near: (index: number) => boolean) {
    this.notify([...this.targets].map((target, i) => ({ target, isIntersecting: near(i) })));
  }
}

const only = (): FakeObserver => {
  const [io, ...rest] = FakeObserver.live;
  if (!io || rest.length > 0) throw new Error("want exactly one live observer");
  return io;
};

beforeEach(() => {
  FakeObserver.live = [];
  FakeObserver.made = 0;
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ids = (step: "base" | "protein" | "veg") =>
  INGREDIENTS.filter((i) => i.step === step && !i.retired).map((i) => i.id);
const first = (step: "base" | "protein" | "veg") => ids(step)[0] ?? "";
const regular = (id: string) => ({ id, portion: "regular" as const });

const LONE: Bowl = {
  base: [regular(first("base"))],
  protein: [regular(first("protein"))],
  veg: [],
  sauces: [],
};

const SAUCES = ARCHETYPES[0]?.bowl.sauces ?? [];

/** Fifty different saved bowls. */
const FIFTY: SavedBowl[] = ids("base")
  .flatMap((b) =>
    ids("protein").map((p) => ({
      ...LONE,
      base: [regular(b)],
      protein: [regular(p)],
      sauces: SAUCES,
    })),
  )
  .slice(0, 50)
  .map((bowl, i) => ({ code: encode(bowl), name: `Bowl ${String(i)}`, savedAt: i }));

function list(bowls: SavedBowl[]) {
  return render(
    <main>
      <MyBowls
        bowls={bowls}
        brokenCodes={[]}
        onOpen={noop}
        onRemove={noop}
        onCopy={noop}
        onShare={noop}
        onBuild={noop}
      />
    </main>,
  );
}

describe("bowl thumbnail away from the viewport", () => {
  it("draws a lone topping as one mound resting at the center, so the base still shows", () => {
    const { container } = render(<BowlThumb bowl={LONE} sauces={[]} />);
    expect(container.querySelector(VECTOR)).not.toBeNull();
    const mounds = container.querySelectorAll('[data-part="mound"]');
    expect(mounds).toHaveLength(1);
    const at = (name: string) => Number(mounds[0]?.getAttribute(name));
    expect(at("cx")).toBe(500);
    expect(at("cy") + at("ry")).toBe(RING.cy);
    expect(at("rx")).toBeLessThan(300);
  });

  it("draws one mound per topping, a plain shape per sauce and no image", () => {
    const veg = ids("veg").slice(0, 3).map(regular);
    const bowl: Bowl = { ...LONE, veg, sauces: [["s-ketchup"]] };
    const sauce = { name: "x", presetId: null, color: "#aa3300", style: "drizzle" as const };
    const { container } = render(<BowlThumb bowl={bowl} sauces={[sauce]} />);
    expect(container.querySelectorAll('[data-part="mound"]')).toHaveLength(4);
    expect(container.querySelectorAll("path[fill='#aa3300']")).toHaveLength(1);
    expect(container.querySelectorAll("image")).toHaveLength(0);
    expect(container.querySelectorAll("*").length).toBeLessThan(25);
  });

  it("is the empty bowl for a bowl that can't be rebuilt", () => {
    const { container } = render(<BowlThumb bowl={null} sauces={[]} />);
    expect(container.querySelector('[data-layer="bowl"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-part="mound"]')).toHaveLength(0);
  });
});

describe("bowl thumbnail near the viewport", () => {
  it("paints the bowl from 1x art", async () => {
    const { container } = render(<BowlThumb bowl={LONE} sauces={[]} />);
    act(() => {
      only().see(() => true);
    });
    await waitFor(() => {
      expect(container.querySelector(PAINTED)).not.toBeNull();
    });
    const hrefs = [...container.querySelectorAll("image")].map((i) => i.getAttribute("href"));
    expect(hrefs).toContain(getArt("bowl").hero.src1x);
    expect(hrefs).toContain(getArt(first("base")).base?.src1x);
    expect(hrefs).toContain(getArt(first("protein")).portion?.src1x);
    expect(hrefs.every((h) => h?.includes("@1x"))).toBe(true);
  });

  it("draws the strip in front of a topping on the seam from both bases, in 1x art", async () => {
    const [left = "", right = ""] = ids("base");
    const bowl: Bowl = { ...LONE, base: [regular(left), regular(right)] };
    const { container } = render(<BowlThumb bowl={bowl} sauces={[]} />);
    act(() => {
      only().see(() => true);
    });
    await waitFor(() => {
      expect(container.querySelector(PAINTED)).not.toBeNull();
    });
    const strip = [...container.querySelectorAll('[data-part="front"] image')];
    const srcs = [getArt(left).base?.src1x, getArt(right).base?.src1x];
    expect(srcs.every((src) => src?.includes("@1x"))).toBe(true);
    expect(strip.map((i) => i.getAttribute("href"))).toEqual(srcs);
  });

  it("keeps the vector bowl when the art will not load", async () => {
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decode() {
          return Promise.reject(new Error("offline"));
        }
      },
    );
    const { container } = render(<BowlThumb bowl={LONE} sauces={[]} />);
    await act(async () => {
      only().see(() => true);
      await Promise.resolve();
    });
    expect(container.querySelector(PAINTED)).toBeNull();
    expect(container.querySelector(VECTOR)).not.toBeNull();
  });

  it("paints the bowl when only a topping will not load, and leaves the gap to its stand-in", async () => {
    const missing = getArt(first("protein")).portion?.src1x;
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decode() {
          return this.src === missing ? Promise.reject(new Error("404")) : Promise.resolve();
        }
      },
    );
    const { container } = render(<BowlThumb bowl={LONE} sauces={[]} />);
    act(() => {
      only().see(() => true);
    });
    await waitFor(() => {
      expect(container.querySelector(PAINTED)).not.toBeNull();
    });
    expect(
      container.querySelector('[data-part="fallback"] + [data-part="portion-image"]'),
    ).not.toBeNull();
  });

  it("gives every painted bowl its own clip ids", async () => {
    const { container } = render(
      <>
        <BowlThumb bowl={LONE} sauces={[]} />
        <BowlThumb bowl={LONE} sauces={[]} />
      </>,
    );
    act(() => {
      only().see(() => true);
    });
    await waitFor(() => {
      expect(container.querySelectorAll(PAINTED)).toHaveLength(2);
    });
    const all = [...container.querySelectorAll("[id]")].map((e) => e.id);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("a long list", () => {
  it("paints only the rows near the viewport, with one shared observer", async () => {
    const { container, unmount } = list(FIFTY);
    expect(container.querySelectorAll(VECTOR)).toHaveLength(50);
    expect(FakeObserver.made).toBe(1);
    const io = only();
    expect(io.targets.size).toBe(50);
    // The page scrolls inside `main`, and a margin only reaches past the observer's own root.
    expect(io.options.root?.tagName).toBe("MAIN");

    act(() => {
      io.see((i) => i < 8);
    });
    await waitFor(() => {
      expect(container.querySelectorAll(PAINTED)).toHaveLength(8);
    });
    expect(container.querySelectorAll(VECTOR)).toHaveLength(42);

    act(() => {
      io.see((i) => i >= 40);
    });
    await waitFor(() => {
      expect(container.querySelectorAll(PAINTED)).toHaveLength(10);
    });
    expect(container.querySelectorAll(VECTOR)).toHaveLength(40);

    unmount();
    expect(FakeObserver.live).toHaveLength(0);
  });

  it("shows the painted empty bowl when nothing is saved", async () => {
    list([]);
    act(() => {
      only().see(() => true);
    });
    const empty = screen.getByTestId("my-bowls-empty");
    await waitFor(() => {
      expect(empty.querySelector(`${PAINTED} image`)?.getAttribute("href")).toBe(
        getArt("bowl").hero.src1x,
      );
    });
    expect(empty.querySelectorAll("image")).toHaveLength(1);
    // Nothing hot in it, so no steam.
    expect(empty.querySelector('[data-layer="steam"]')).toBeNull();
  });
});
