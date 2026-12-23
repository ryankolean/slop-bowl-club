// /bowls/:slug (T41; spec Goals 18, W13): the recipe page for each house bowl, Build this bowl onto
// the Reveal, More bowls, and a friendly page for a slug that is not on the menu.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.tsx";
import { clearToast } from "../../src/components/Toast/index.ts";
import { ARCHETYPES, ingredientById } from "../../src/data/index.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { roundMacros } from "../../src/lib/macros.ts";
import { finishAll } from "../../src/motion/registry.ts";
import { getPlatform } from "../../src/platform/index.ts";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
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
});

async function open(slug: string) {
  render(<App initialPath={`/bowls/${slug}`} />);
  return screen.findByTestId("page-archetype", {}, { timeout: 5000 });
}

describe("Archetype page", () => {
  it.each(ARCHETYPES.map((a) => [a.slug, a] as const))(
    "%s shows its name, blurb, macros, grams and sauce recipe",
    async (_slug, a) => {
      await open(a.slug);
      const derived = deriveBowl(a.bowl);
      const m = roundMacros(derived.macros);
      expect(screen.getByTestId("archetype-title").textContent).toBe(a.name);
      expect(screen.getByTestId("archetype-blurb").textContent).toBe(a.blurb);
      const macros = screen.getByTestId("archetype-macros").textContent;
      expect(macros).toContain(`${String(m.kcal)} kcal`);
      expect(macros).toContain(`${String(m.protein)} g protein`);
      const lines = within(screen.getByTestId("archetype-ingredients")).getAllByRole("listitem");
      const picks = [...a.bowl.base, ...a.bowl.protein, ...a.bowl.veg];
      expect(lines).toHaveLength(picks.length);
      expect(lines[0]?.textContent).toBe(
        `${ingredientById(picks[0]?.id ?? "")?.name ?? ""}${String(derived.grams.base[0])} g`,
      );
      expect(screen.getByTestId("archetype-sauce-0").textContent).toContain(
        derived.sauces[0]?.name ?? "missing",
      );
      expect(document.title).toBe(`${a.name} slop bowl recipe | Slop Bowl Club`);
    },
  );

  it("shows the bowl's picture, with its space reserved", async () => {
    await open("taco");
    const img = screen.getByTestId("archetype-bowl").querySelector("img");
    expect(img?.getAttribute("src")).toBe("/bowls/taco.webp");
    expect(img?.getAttribute("alt")).toBe("");
    expect(Number(img?.getAttribute("width"))).toBeGreaterThan(0);
    expect(img?.getAttribute("height")).toBe(img?.getAttribute("width"));
  });

  it("shows the diet and allergen tags with a link to what they mean", async () => {
    const a = ARCHETYPES.find((x) => x.slug === "gochujang-beef");
    if (!a) throw new Error("missing archetype");
    await open(a.slug);
    const derived = deriveBowl(a.bowl);
    expect(screen.getByTestId("archetype-diet").textContent).toBe("Omni");
    for (const allergen of derived.allergens) {
      expect(screen.getByTestId(`tag-${allergen}`)).toBeTruthy();
    }
    expect(screen.getByTestId("archetype-legend").getAttribute("href")).toBe("/about");
  });

  it("Build this bowl loads the bowl and lands on its Reveal", async () => {
    await open("mediterranean");
    fireEvent.click(screen.getByTestId("archetype-build"));
    expect(await screen.findByTestId("page-build", {}, { timeout: 5000 })).toBeTruthy();
    act(() => {
      finishAll();
    });
    expect(await screen.findByTestId("reveal", {}, { timeout: 5000 })).toBeTruthy();
    expect(document.title).toBe("Slop Bowl Club");
  });

  it("links to three other house bowls, and following one opens that recipe", async () => {
    await open("chipotle-style");
    const more = within(screen.getByTestId("archetype-more")).getAllByRole("link");
    expect(more).toHaveLength(3);
    const hrefs = more.map((l) => l.getAttribute("href"));
    expect(hrefs).not.toContain("/bowls/chipotle-style");
    expect(new Set(hrefs).size).toBe(3);
    fireEvent.click(more[0] as HTMLElement);
    const next = await screen.findByTestId("archetype-title");
    expect(`/bowls/${screen.getByTestId("page-archetype").dataset["slug"] ?? ""}`).toBe(hrefs[0]);
    expect(next.textContent).not.toBe("Chipotle-style");
  });

  it("wraps More bowls around the end of the list", async () => {
    const last = ARCHETYPES.at(-1);
    if (!last) throw new Error("no archetypes");
    await open(last.slug);
    const first = ARCHETYPES[0]?.slug ?? "";
    expect(screen.getByTestId(`archetype-more-${first}`)).toBeTruthy();
  });

  it("shows a way back for a slug that is not on the menu, kept out of search", async () => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "index";
    document.head.append(robots);
    await open("not-a-bowl");
    expect(screen.getByTestId("archetype-not-found")).toBeTruthy();
    expect(screen.getByTestId("archetype-home").getAttribute("href")).toBe("/");
    expect(robots.content).toBe("noindex");
    cleanup();
    expect(robots.content).toBe("index");
    robots.remove();
  });

  it("resolves every landing link to its recipe", async () => {
    for (const a of ARCHETYPES) {
      const { unmount } = render(<App initialPath={`/bowls/${a.slug}`} />);
      expect(
        (await screen.findByTestId("archetype-title", {}, { timeout: 5000 })).textContent,
      ).toBe(a.name);
      unmount();
    }
  });
});
