// The landing (T38; spec Goals 10, Layout, Interruptibility, Reduced motion; W01, D03): headline
// and actions, Surprise me onto the Reveal, My bowls for returning visitors, the 12 archetype links
// and the About footer link, and the self-building hero with Skip, tap-to-skip and reduced motion.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.tsx";
import { pickHeroArchetype } from "../../src/components/Hero/index.ts";
import { clearToast } from "../../src/components/Toast/index.ts";
import type { Filters } from "../../src/contracts/domain.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { finishAll } from "../../src/motion/registry.ts";
import { getPlatform } from "../../src/platform/index.ts";
import { saveBowl } from "../../src/state/myBowls.ts";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  delete document.documentElement.dataset["reducedMotion"];
  vi.spyOn(getPlatform().history, "push").mockImplementation(() => undefined);
  vi.spyOn(getPlatform().history, "pop").mockImplementation(() => undefined);
});

afterEach(() => {
  act(() => {
    finishAll();
    clearToast();
  });
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset["reducedMotion"];
});

async function landing(filters?: Filters) {
  render(<App initialPath="/" {...(filters ? { filters } : {})} />);
  return screen.findByTestId("page-landing", {}, { timeout: 5000 });
}

/** Lets the hero start: its photos load (at once in jsdom), then the seed paint and its frames. */
async function afterPaint() {
  await waitFor(() => {
    expect(screen.getByTestId("hero").dataset["state"]).not.toBe("waiting");
  });
}

describe("Landing", () => {
  it("shows the headline with Build your bowl and Surprise me", async () => {
    await landing();
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Build your bowl.");
    expect(screen.getByTestId("landing-build").getAttribute("href")).toBe("/build");
    expect(screen.getByTestId("landing-surprise").tagName).toBe("BUTTON");
  });

  it("goes to the builder from Build your bowl", async () => {
    await landing();
    fireEvent.click(screen.getByTestId("landing-build"));
    expect(await screen.findByTestId("page-build", {}, { timeout: 5000 })).toBeTruthy();
  });

  it("lands Surprise me on the Reveal of a bowl that respects the saved filters", async () => {
    await landing({ diet: "vegan", freeOf: [] });
    fireEvent.click(screen.getByTestId("landing-surprise"));
    expect(await screen.findByTestId("reveal", {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByTestId("reveal-diet").textContent.toLowerCase()).toContain("vegan");
  });

  it("links every archetype page by slug", async () => {
    await landing();
    expect(ARCHETYPES).toHaveLength(12);
    for (const a of ARCHETYPES) {
      const link = screen.getByTestId(`landing-bowl-${a.slug}`);
      expect(link.getAttribute("href")).toBe(`/bowls/${a.slug}`);
      expect(link.textContent).toContain(a.name);
    }
  });

  it("gives every popular bowl a lazy picture that reserves its space and adds nothing to the name", async () => {
    await landing();
    for (const a of ARCHETYPES) {
      const link = screen.getByRole("link", { name: a.name });
      expect(link).toBe(screen.getByTestId(`landing-bowl-${a.slug}`));
      const img = link.querySelector("img");
      expect(img?.getAttribute("src")).toBe(`/bowls/${a.slug}-small.webp`);
      expect(img?.getAttribute("alt")).toBe("");
      expect(img?.getAttribute("loading")).toBe("lazy");
      expect(Number(img?.getAttribute("width"))).toBeGreaterThan(0);
      expect(img?.getAttribute("height")).toBe(img?.getAttribute("width"));
    }
  });

  it("draws the bowl itself when its picture will not load", async () => {
    await landing();
    const link = screen.getByTestId("landing-bowl-taco");
    fireEvent.error(link.querySelector("img") as HTMLImageElement);
    expect(link.querySelector("img")).toBeNull();
    await waitFor(() => {
      expect(link.querySelector('[data-bowl="painted"]')).not.toBeNull();
    });
    expect(link.textContent).toBe("Taco");
  });

  it("links About from the footer", async () => {
    await landing();
    const about = screen.getByTestId("landing-about");
    expect(about.getAttribute("href")).toBe("/about");
    expect(about.closest("footer")).not.toBeNull();
  });

  it("hides My bowls from a first-time visitor", async () => {
    await landing();
    expect(screen.queryByTestId("landing-my")).toBeNull();
  });

  it("shows My bowls with the count to a visitor with saved bowls", async () => {
    saveBowl("AAA", "One");
    saveBowl("BBB", "Two");
    await landing();
    const my = screen.getByTestId("landing-my");
    expect(my.getAttribute("href")).toBe("/my");
    expect(my.textContent).toBe("My bowls (2)");
  });
});

describe("Hero", () => {
  it("draws an archetype bowl with the C6 layers for the replay", async () => {
    await landing();
    const svg = screen.getByTestId("hero-svg");
    expect(svg.querySelector('[data-layer="bowl"]')).not.toBeNull();
    expect(svg.querySelector('[data-layer="floor-0"]')).not.toBeNull();
    expect(svg.querySelector('[data-layer="wedge-0"]')).not.toBeNull();
    expect(svg.querySelector('[data-layer="sauce-0"]')).not.toBeNull();
    // Decorative: nothing inside it takes focus.
    expect(svg.querySelector("[tabindex], [role=button]")).toBeNull();
    const art = screen.getByTestId("hero-bowl");
    expect(art.getAttribute("role")).toBe("img");
    expect(art.getAttribute("aria-label")).toMatch(/bowl/i);
  });

  it("stays hidden until its photos load, then seeds a tiny faint paint before showing", async () => {
    let loaded: () => void = () => undefined;
    const photos = new Promise<void>((r) => (loaded = r));
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decode() {
          return photos;
        }
      },
    );
    await landing();
    const art = screen.getByTestId("hero-bowl");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(art.style.opacity).toBe("0");
    expect(screen.getByTestId("hero").dataset["state"]).toBe("waiting");

    await act(async () => {
      loaded();
      await photos;
    });
    expect(Number(art.style.opacity)).toBeLessThan(0.05);
    expect(art.style.transform).toContain("scale(0.05");

    await afterPaint();
    expect(art.style.transform).not.toContain("scale(0.05");
  });

  it("builds itself after first paint and offers Skip while it plays", async () => {
    await landing();
    await afterPaint();
    expect(screen.getByTestId("hero").dataset["state"]).toBe("playing");
    expect(screen.getByTestId("hero-skip").hidden).toBe(false);
  });

  it("finishes on Skip and moves focus to Build your bowl", async () => {
    await landing();
    await afterPaint();
    const skip = screen.getByTestId("hero-skip");
    skip.focus();
    fireEvent.click(skip);
    expect(screen.getByTestId("hero").dataset["state"]).toBe("done");
    expect(screen.getByTestId("hero-bowl").style.opacity).toBe("1");
    expect(skip.hidden).toBe(true);
    expect(document.activeElement).toBe(screen.getByTestId("landing-build"));
  });

  it("finishes on a tap on empty space, never on a button", async () => {
    await landing();
    await afterPaint();
    // A modified click on a link stays on the page, so the hero can be checked after it.
    fireEvent.click(screen.getByTestId("landing-bowl-taco"), { ctrlKey: true });
    expect(screen.getByTestId("hero").dataset["state"]).toBe("playing");
    fireEvent.click(screen.getByTestId("page-landing"));
    expect(screen.getByTestId("hero").dataset["state"]).toBe("done");
  });

  it("keeps the bowl hidden on a tap while its photos load, then shows it finished", async () => {
    let loaded: () => void = () => undefined;
    const photos = new Promise<void>((r) => (loaded = r));
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        decode() {
          return photos;
        }
      },
    );
    await landing();
    const art = screen.getByTestId("hero-bowl");
    fireEvent.click(screen.getByTestId("landing-title"));
    expect(screen.getByTestId("hero").dataset["state"]).toBe("done");
    expect(art.style.opacity).toBe("0");

    await act(async () => {
      loaded();
      await photos;
    });
    expect(art.style.transform).toContain("scale(0.05");
    await waitFor(() => {
      expect(art.style.opacity).toBe("1");
    });
    expect(art.style.transform).not.toContain("scale(0.05");
  });

  it("shows the finished bowl with no Skip under reduced motion", async () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    await landing();
    await afterPaint();
    expect(screen.getByTestId("hero").dataset["state"]).toBe("done");
    expect(screen.getByTestId("hero-skip").hidden).toBe(true);
  });

  it("picks an archetype from its seed, the same one for the same seed", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const a = pickHeroArchetype(seed);
      expect(pickHeroArchetype(seed)).toBe(a);
      seen.add(a.slug);
    }
    expect(seen.size).toBeGreaterThan(6);
  });
});
