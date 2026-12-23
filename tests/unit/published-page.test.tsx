// T51: /b/:id (spec, Community (M2); W16): loading, a missing bowl, a failed read with Try again,
// and a loaded bowl with its stats, spoons, Build this bowl and recipe.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { App } from "../../src/App.tsx";
import type { BowlRes } from "../../src/components/Spoons/index.ts";
import { clearToast } from "../../src/components/Toast/index.ts";
import { ARCHETYPES, ingredientById } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { roundMacros } from "../../src/lib/macros.ts";
import { finishAll } from "../../src/motion/registry.ts";
import { getPlatform } from "../../src/platform/index.ts";

const archetype = ARCHETYPES.find((a) => a.slug === "peanut-tofu");
if (!archetype) throw new Error("fixture: no peanut-tofu archetype");
const BOWL = archetype.bowl;
const derived = deriveBowl(BOWL);
const m = roundMacros(derived.macros);

let n = 0;
// A fresh id per test: the page keeps bowls it has read in a module cache.
const nextId = () => `pageTest${String(n++).padStart(3, "0")}`;

function bowlRes(id: string, extra: Partial<BowlRes> = {}): BowlRes {
  return {
    id,
    code: encode(BOWL),
    name: derived.name,
    family: derived.family,
    diet: derived.diet,
    allergens: derived.allergens,
    macros: { kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat },
    avg: 167 / 38,
    count: 38,
    score: 4.3,
    mine: null,
    ...extra,
  };
}

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    }),
  );

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;
let fetchMock: Mock<FetchFn>;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.spyOn(getPlatform().history, "push").mockImplementation(() => undefined);
  vi.spyOn(getPlatform().history, "pop").mockImplementation(() => undefined);
  fetchMock = vi.fn<FetchFn>();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  act(() => {
    finishAll();
    clearToast();
  });
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open(id: string) {
  render(<App initialPath={`/b/${id}`} />);
  return screen.findByTestId("page-published", {}, { timeout: 5000 });
}

describe("Published page", () => {
  it("shows the bowl: name, macros, tags, average, spoons, actions and recipe", async () => {
    const id = nextId();
    fetchMock.mockImplementation(() => json(bowlRes(id)));
    await open(id);
    expect((await screen.findByTestId("published-name")).textContent).toBe(derived.name);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`/api/bowls/${id}`);
    expect(screen.getByTestId("published-macros").textContent).toBe(
      `${String(m.kcal)} kcal · P ${String(m.protein)} g · C ${String(m.carbs)} g · F ${String(m.fat)} g`,
    );
    expect(screen.getByTestId("published-diet").textContent).toBe("Vegetarian");
    expect(screen.getByTestId("published-average").textContent).toBe("4.4 average · 38 ratings");
    expect(screen.getByRole("group", { name: "Rate this slop" })).toBeTruthy();
    expect(screen.getByTestId("published-build").textContent).toBe("Build this bowl");
    expect(screen.getByTestId("published-share-image")).toBeTruthy();
    expect(screen.getByTestId("published-share-link")).toBeTruthy();
    const lines = within(screen.getByTestId("published-ingredients")).getAllByRole("listitem");
    const first = BOWL.base[0]?.id ?? "";
    expect(lines[0]?.textContent).toBe(
      `${ingredientById(first)?.name ?? ""}${String(derived.grams.base[0])} g`,
    );
    expect(screen.getByTestId("published-sauce-0").textContent).toContain(
      derived.sauces[0]?.name ?? "missing",
    );
    expect(document.activeElement).toBe(screen.getByTestId("published-name"));
    expect(document.title).toBe(`${derived.name} | Slop Bowl Club`);
  });

  it("paints the bowl, its food in the food layers", async () => {
    const id = nextId();
    fetchMock.mockImplementation(() => json(bowlRes(id)));
    await open(id);
    const art = await screen.findByTestId("published-bowl");
    await waitFor(() => {
      expect(art.querySelector('[data-bowl="painted"]')).not.toBeNull();
    });
    const toppings = BOWL.protein.length + BOWL.veg.length;
    expect(art.querySelectorAll('[data-part="portion-image"]')).toHaveLength(toppings);
    expect(art.querySelectorAll('[data-part="base-image"]')).toHaveLength(BOWL.base.length);
    expect(art.querySelectorAll('[data-layer^="sauce-"]')).toHaveLength(BOWL.sauces.length);
  });

  it("says when nobody has rated it yet", async () => {
    const id = nextId();
    fetchMock.mockImplementation(() => json(bowlRes(id, { avg: 0, count: 0 })));
    await open(id);
    expect((await screen.findByTestId("published-average")).textContent).toBe(
      "No ratings yet. Be the first.",
    );
  });

  it("rates the bowl and shows the new average", async () => {
    const id = nextId();
    fetchMock.mockImplementation((url: string) =>
      url.endsWith("/rating")
        ? json({ id, avg: 172 / 39, count: 39, score: 4.31, mine: 5 })
        : json(bowlRes(id)),
    );
    await open(id);
    fireEvent.click(await screen.findByTestId("spoons-5"));
    expect(
      await screen.findByText("You gave it 5. Tap to change.", {}, { timeout: 3000 }),
    ).toBeTruthy();
    expect(screen.getByTestId("published-average").textContent).toBe("4.4 average · 39 ratings");
  });

  it("shows a friendly page for a bowl that is gone", async () => {
    fetchMock.mockImplementation(() => json({ error: { code: "not_found", message: "" } }, 404));
    await open(nextId());
    expect((await screen.findByTestId("published-missing")).textContent).toContain(
      "This bowl wandered off",
    );
    expect(screen.getByTestId("published-build-own")).toBeTruthy();
  });

  it("offers Try again when the read fails, and loads on retry", async () => {
    const id = nextId();
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError("offline")));
    fetchMock.mockImplementation(() => json(bowlRes(id)));
    await open(id);
    fireEvent.click(await screen.findByTestId("published-retry"));
    expect((await screen.findByTestId("published-name")).textContent).toBe(derived.name);
  });

  it("Build this bowl opens it on the Reveal with the replay", async () => {
    const id = nextId();
    fetchMock.mockImplementation(() => json(bowlRes(id)));
    await open(id);
    fireEvent.click(await screen.findByTestId("published-build"));
    await screen.findByTestId("page-build", {}, { timeout: 5000 });
    expect((await screen.findByTestId("reveal-name")).textContent).toContain(derived.name);
    expect(screen.getByTestId("reveal-eyebrow").textContent).toBe("Someone's slop bowl");
  });
});
