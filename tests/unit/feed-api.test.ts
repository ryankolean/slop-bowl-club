// T52: the feed asks the T50 API for exactly what the controls say, and refuses a malformed answer.
import { describe, expect, it } from "vitest";
import { boardQueryString, feedQueryString, isFeedRes } from "../../src/components/Feed/api.ts";
import type { FeedItem } from "../../src/contracts/api.ts";

const item: FeedItem = {
  id: "abc",
  code: "AQEB",
  name: "Peanut Tofu Situation",
  family: "soy-seitan",
  diet: "vegan",
  allergens: ["peanut", "soy"],
  macros: { kcal: 580, protein: 30, carbs: 66, fat: 20 },
  avg: 4.4,
  count: 38,
  score: 4.3,
};

describe("feed query", () => {
  it("asks for Top this week by default", () => {
    expect(feedQueryString({ sort: "top", window: "week" })).toBe("sort=top&window=week");
  });

  it("sends the window only with Top, which is the one sort it ranks", () => {
    expect(feedQueryString({ sort: "new", window: "all" })).toBe("sort=new");
    expect(feedQueryString({ sort: "protein", window: "week" })).toBe("sort=protein");
    expect(feedQueryString({ sort: "top", window: "all" })).toBe("sort=top&window=all");
  });

  it("adds family, diet, free-of allergens in catalog order and the cursor", () => {
    const qs = feedQueryString({
      sort: "top",
      window: "week",
      family: "soy-seitan",
      diet: "vegetarian",
      freeOf: ["sesame", "peanut"],
      cursor: "WyJ0b3AtYWxsIiwzLjUsImEiXQ",
    });
    const p = new URLSearchParams(qs);
    expect(p.get("family")).toBe("soy-seitan");
    expect(p.get("diet")).toBe("vegetarian");
    expect(p.get("freeOf")).toBe("peanut,sesame");
    expect(p.get("cursor")).toBe("WyJ0b3AtYWxsIiwzLjUsImEiXQ");
  });

  it("leaves out empty filters", () => {
    expect(feedQueryString({ sort: "new", window: "week", freeOf: [] })).toBe("sort=new");
  });

  it("asks the leaderboard for a family and window", () => {
    expect(boardQueryString("beef", "week")).toBe("family=beef&window=week");
  });
});

describe("feed response guard", () => {
  it("accepts a well-formed page and the last page", () => {
    expect(isFeedRes({ items: [item], cursor: "abc" })).toBe(true);
    expect(isFeedRes({ items: [], cursor: null })).toBe(true);
  });

  it("refuses bodies that are not a FeedRes", () => {
    expect(isFeedRes(null)).toBe(false);
    expect(isFeedRes({ items: [item] })).toBe(false);
    expect(isFeedRes({ items: [{ ...item, family: "tofu" }], cursor: null })).toBe(false);
    expect(isFeedRes({ items: [{ ...item, allergens: ["gravel"] }], cursor: null })).toBe(false);
    expect(isFeedRes({ items: [{ ...item, avg: "4.4" }], cursor: null })).toBe(false);
    expect(isFeedRes({ items: [{ ...item, macros: { kcal: 1, protein: 1 } }], cursor: null })).toBe(
      false,
    );
    expect(isFeedRes({ items: [item], cursor: "" })).toBe(false);
  });
});
