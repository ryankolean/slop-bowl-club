// W15 Slop Feed on a phone: Top this week with Soy & Seitan picked, so its leaderboard shows, and two
// filters on (Filters · 2). A fixture carries no API data (C9), so on the w15 routes the feed reads
// sample bowls in memory (src/components/Feed/fixtureFeed.ts) and opens on the picked family.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w15",
  route: "/feed",
  state: initialState,
  filters: { diet: "vegetarian", freeOf: ["shellfish"] },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["header", "page-feed", "feed-sort-top", "feed-board", "feed-card-fixture01"],
    order: ["feed-sort-top", "feed-board", "feed-card-fixture01"],
  },
  wireframe: "w15",
  spec: "Community (M2) > Experience (Feed, Leaderboards); Ranking",
  harness: "app",
} satisfies Fixture;
