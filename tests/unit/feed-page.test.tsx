// T52: /feed (W15) asks the API for each sort, window, family and filter change, pages with the
// keyset cursor, shows the family leaderboard, links cards to /b/<id> and covers loading, empty and
// error states with kind copy.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.tsx";
import type { FeedItem, FeedRes } from "../../src/contracts/api.ts";
import { ROUTES } from "../../src/contracts/constants.ts";

function makeItem(n: number, over: Partial<FeedItem> = {}): FeedItem {
  return {
    id: `b${String(n)}`,
    code: "AQEB",
    name: `Bowl ${String(n)}`,
    family: "soy-seitan",
    diet: "vegan",
    allergens: ["soy"],
    macros: { kcal: 500 + n, protein: 30, carbs: 60, fat: 15 },
    avg: 4.4,
    count: 38,
    score: 4.3,
    ...over,
  };
}

type Route = (url: URL) => FeedRes | number;
let feedRoute: Route;
let boardRoute: Route;
let calls: URL[];

function json(body: FeedRes | number): Response {
  if (typeof body === "number") return new Response("{}", { status: body });
  return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
}

beforeEach(() => {
  localStorage.clear();
  calls = [];
  feedRoute = () => ({ items: [makeItem(1), makeItem(2)], cursor: null });
  boardRoute = () => ({ items: [makeItem(1)], cursor: null });
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string) => {
      const url = new URL(input, "http://localhost");
      calls.push(url);
      if (url.pathname === "/api/bowls") return Promise.resolve(json(feedRoute(url)));
      if (url.pathname === "/api/leaderboard") return Promise.resolve(json(boardRoute(url)));
      return Promise.resolve(new Response(null, { status: 404 }));
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const feedCalls = () => calls.filter((u) => u.pathname === "/api/bowls");
const lastFeed = () => {
  const u = feedCalls().at(-1);
  if (!u) throw new Error("no feed request");
  return u.searchParams;
};

async function mount() {
  render(<App initialPath={ROUTES.feed} />);
  await screen.findByTestId("page-feed");
}

describe("Slop Feed page", () => {
  it("opens on Top this week and shows each card's name, macros, diet and spoons", async () => {
    await mount();
    const card = await screen.findByTestId("feed-card-b1");
    expect(lastFeed().get("sort")).toBe("top");
    expect(lastFeed().get("window")).toBe("week");
    expect(within(card).getByText("Bowl 1")).toBeTruthy();
    expect(within(card).getByText("501 kcal · P30 C60 F15 · Vegan")).toBeTruthy();
    expect(within(card).getByRole("img", { name: "4.4 of 5 spoons from 38 votes" })).toBeTruthy();
    expect(screen.getByTestId("feed-sort-top").getAttribute("aria-pressed")).toBe("true");
  });

  it("links each card to its bowl page", async () => {
    await mount();
    const link = await screen.findByTestId("feed-card-link-b2");
    expect(link.getAttribute("href")).toBe("/b/b2");
  });

  it("refetches for each sort and hides the window outside Top", async () => {
    await mount();
    await screen.findByTestId("feed-card-b1");
    fireEvent.click(screen.getByTestId("feed-sort-new"));
    await screen.findByTestId("feed-card-b1");
    expect(lastFeed().get("sort")).toBe("new");
    expect(lastFeed().has("window")).toBe(false);
    expect(screen.queryByTestId("feed-window-week")).toBeNull();

    fireEvent.click(screen.getByTestId("feed-sort-protein"));
    await screen.findByTestId("feed-card-b1");
    expect(lastFeed().get("sort")).toBe("protein");

    fireEvent.click(screen.getByTestId("feed-sort-top"));
    fireEvent.click(await screen.findByTestId("feed-window-all"));
    await screen.findByTestId("feed-card-b1");
    expect(lastFeed().get("window")).toBe("all");
  });

  it("filters by family and shows that family's leaderboard, top 10 behind See", async () => {
    boardRoute = () => ({
      items: Array.from({ length: 10 }, (_, i) => makeItem(i + 1)),
      cursor: null,
    });
    await mount();
    fireEvent.click(await screen.findByTestId("feed-family-soy-seitan"));
    const board = await screen.findByTestId("feed-board");
    expect(lastFeed().get("family")).toBe("soy-seitan");
    const lb = calls.filter((u) => u.pathname === "/api/leaderboard").at(-1);
    expect(lb?.searchParams.get("family")).toBe("soy-seitan");
    expect(lb?.searchParams.get("window")).toBe("week");
    expect(within(board).getByText("Top Soy & Seitan bowls this week")).toBeTruthy();

    const toggle = within(board).getByTestId("feed-board-toggle");
    expect(toggle.textContent).toBe("See 10");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(within(board).getAllByRole("listitem")).toHaveLength(10);

    // Tapping the picked family again clears it.
    fireEvent.click(screen.getByTestId("feed-family-soy-seitan"));
    await screen.findByTestId("feed-card-b1");
    expect(lastFeed().has("family")).toBe(false);
    expect(screen.queryByTestId("feed-board")).toBeNull();
  });

  it("sends the shared diet and Free of filters, and counts them on the button", async () => {
    await mount();
    fireEvent.click(screen.getByTestId("feed-filters-open"));
    fireEvent.click(await screen.findByTestId("feed-filters-diet-vegetarian"));
    fireEvent.click(screen.getByTestId("feed-filters-free-sesame"));
    await screen.findByTestId("feed-card-b1");
    expect(lastFeed().get("diet")).toBe("vegetarian");
    expect(lastFeed().get("freeOf")?.split(",")).toContain("sesame");
    expect(screen.getByTestId("feed-filters-open").textContent).toMatch(/^Filters · \d$/);
    fireEvent.click(screen.getByTestId("feed-filters-clear"));
    await screen.findByTestId("feed-card-b1");
    expect(lastFeed().has("diet")).toBe(false);
    expect(lastFeed().has("freeOf")).toBe(false);
  });

  it("pages with the cursor through Load more and stops at the last page", async () => {
    feedRoute = (u) =>
      u.searchParams.get("cursor") === "next"
        ? { items: [makeItem(3)], cursor: null }
        : { items: [makeItem(1), makeItem(2)], cursor: "next" };
    await mount();
    await screen.findByTestId("feed-card-b2");
    fireEvent.click(screen.getByTestId("feed-more"));
    await screen.findByTestId("feed-card-b3");
    expect(lastFeed().get("cursor")).toBe("next");
    expect(screen.getAllByTestId(/^feed-card-b\d$/)).toHaveLength(3);
    expect(screen.queryByTestId("feed-more")).toBeNull();
    expect(screen.getByTestId("feed-end")).toBeTruthy();
  });

  it("shows skeletons while loading, then the cards", async () => {
    let release: (r: FeedRes) => void = () => undefined;
    const pending = new Promise<FeedRes>((r) => (release = r));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string) => {
        const url = new URL(input, "http://localhost");
        if (url.pathname !== "/api/bowls") return new Response(null, { status: 404 });
        return json(await pending);
      }),
    );
    await mount();
    const list = screen.getByTestId("feed-list");
    expect(list.getAttribute("aria-busy")).toBe("true");
    expect(list.querySelectorAll("[data-skeleton]")).toHaveLength(3);
    await act(async () => {
      release({ items: [makeItem(1)], cursor: null });
      await pending;
    });
    await screen.findByTestId("feed-card-b1");
  });

  it("offers Try again when the feed fails, and recovers", async () => {
    feedRoute = () => 500;
    await mount();
    const error = await screen.findByTestId("feed-error");
    feedRoute = () => ({ items: [makeItem(1)], cursor: null });
    fireEvent.click(within(error).getByRole("button", { name: "Try again" }));
    await screen.findByTestId("feed-card-b1");
  });

  it("treats a malformed answer as an error, not a broken card", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(JSON.stringify({ items: [{ id: 1 }] })))),
    );
    await mount();
    await screen.findByTestId("feed-error");
  });

  it("invites the first post when the feed is empty, and clears narrowing when nothing matches", async () => {
    feedRoute = () => ({ items: [], cursor: null });
    boardRoute = () => ({ items: [], cursor: null });
    await mount();
    const empty = await screen.findByTestId("feed-empty");
    expect(within(empty).getByTestId("feed-build").getAttribute("href")).toBe(ROUTES.build);
    await waitFor(() => {
      expect(empty.querySelector('[data-bowl="painted"] [data-layer="bowl"]')).not.toBeNull();
    });

    fireEvent.click(screen.getByTestId("feed-family-beef"));
    const narrowed = await screen.findByTestId("feed-empty");
    fireEvent.click(within(narrowed).getByTestId("feed-clear"));
    await screen.findByTestId("feed-build");
    expect(screen.getByTestId("feed-family-beef").getAttribute("aria-pressed")).toBe("false");
  });

  it("never shames anyone's food choices", async () => {
    feedRoute = () => ({ items: [], cursor: null });
    await mount();
    await screen.findByTestId("feed-empty");
    const text = screen.getByTestId("page-feed").textContent;
    expect(text).not.toMatch(/unhealthy|bad|gross|junk|guilt|cheat/i);
  });
});
