// The Slop Feed (W15; spec, Community (M2)): sorts, the Top window, filters, the picked family's
// leaderboard and cards, 20 a page. Paging loads near the end of the list on its own and keeps a
// "Load more" button as the fallback. Diet and "Free of" are the app's shared filters (C5), so the
// builder and the feed agree.
import { useGSAP } from "@gsap/react";
import { useEffect, useRef, useState } from "react";
import { gsap } from "../../motion/gsap.ts";
import { prefersReducedMotion } from "../../motion/reduced.ts";
import { play } from "../../motion/registry.ts";
import { REDUCED_FADE_SECONDS } from "../../motion/types.ts";
import { ROUTES } from "../../contracts/constants.ts";
import { Link } from "../../router.ts";
import { useFilters } from "../../state/filters.ts";
import { useOverlay } from "../../state/ui.ts";
import { FilterChips, NO_FILTERS, activeFilterCount } from "../FilterBar/index.ts";
import { Sheet } from "../Sheet/index.ts";
import { onFeedFixture } from "./api.ts";
import { FeedCard } from "./FeedCard.tsx";
import { FeedControls, type FeedView } from "./FeedControls.tsx";
import { Leaderboard } from "./Leaderboard.tsx";
import { useBoard, useFeed } from "./useFeed.ts";
import { LoadingMark } from "../LoadingMark/index.ts";
import { BowlThumb } from "../MyBowls/BowlThumb.tsx";
import styles from "./Feed.module.css";

gsap.registerPlugin(useGSAP);

const DEFAULT_VIEW: FeedView = { sort: "top", window: "week", family: undefined };
// The w15 fixtures open on a picked family, as the wireframe draws it.
const initialView = (): FeedView =>
  import.meta.env.VITE_FIXTURES === true && onFeedFixture()
    ? { ...DEFAULT_VIEW, family: "soy-seitan" }
    : DEFAULT_VIEW;

const SKELETONS = 3;
// Start the next page this far before the end, so it usually lands before the reader gets there.
const AHEAD = "600px";

function Skeleton() {
  return (
    <li className={`${styles["card"]} frame-card`} data-skeleton="" aria-hidden="true">
      <div className={styles["thumb"]}>
        <span className={styles["ghostCircle"]} />
      </div>
      <div className={styles["body"]}>
        <span className={styles["ghostLine"]} data-size="name" />
        <span className={styles["ghostLine"]} data-size="meta" />
        <span className={styles["ghostLine"]} data-size="foot" />
      </div>
    </li>
  );
}

export function SlopFeed() {
  const [view, setView] = useState<FeedView>(initialView);
  const [filters, setFilters] = useFilters();
  const [overlay, setOverlay] = useOverlay();
  const feed = useFeed({
    sort: view.sort,
    window: view.window,
    ...(view.family ? { family: view.family } : {}),
    ...(filters.diet !== "all" ? { diet: filters.diet } : {}),
    ...(filters.freeOf.length > 0 ? { freeOf: filters.freeOf } : {}),
  });
  // The board ranks by the Top window; the other sorts have none, so it shows this week.
  const boardWindow = view.sort === "top" ? view.window : "week";
  const board = useBoard(view.family, boardWindow);
  const filterCount = activeFilterCount(filters);
  const narrowed = filterCount > 0 || view.family !== undefined;

  const list = useRef<HTMLUListElement>(null);
  const seen = useRef({ generation: -1, count: 0 });
  useGSAP(
    () => {
      const cards = gsap.utils.toArray<HTMLElement>("[data-feed-card]", list.current);
      const from = seen.current.generation === feed.generation ? seen.current.count : 0;
      seen.current = { generation: feed.generation, count: cards.length };
      const fresh = cards.slice(from);
      if (fresh.length === 0) return;
      const reduced = prefersReducedMotion();
      const tl = gsap.timeline();
      tl.from(
        fresh,
        reduced
          ? { opacity: 0, duration: REDUCED_FADE_SECONDS, clearProps: "opacity" }
          : {
              opacity: 0,
              y: 12,
              duration: 0.28,
              stagger: 0.04,
              ease: "power2.out",
              clearProps: "opacity,transform",
            },
      );
      play("feed:cards", tl);
    },
    { scope: list, dependencies: [feed.items, feed.generation] },
  );

  const sentinel = useRef<HTMLDivElement>(null);
  const { cursor, more, loadMore } = feed;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor || more !== "idle" || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMore();
      },
      { rootMargin: `0px 0px ${AHEAD} 0px` },
    );
    io.observe(el);
    return () => {
      io.disconnect();
    };
  }, [cursor, more, loadMore]);

  const clearAll = () => {
    setFilters(NO_FILTERS);
    setView({ ...view, family: undefined });
  };

  let status = "";
  if (feed.status === "ready") {
    const n = feed.items.length;
    status = n === 0 ? "No bowls here yet" : `${String(n)} ${n === 1 ? "bowl" : "bowls"}`;
  } else if (feed.status === "error") status = "Couldn't load the feed";

  return (
    <div className={styles["feed"]}>
      <FeedControls
        view={view}
        filterCount={filterCount}
        onView={setView}
        onFilters={() => {
          setOverlay("filters");
        }}
      />
      <p className={styles["sr"]} role="status" data-testid="feed-status">
        {status}
      </p>
      {view.family && board && (
        <Leaderboard key={view.family} family={view.family} window={boardWindow} board={board} />
      )}
      {feed.status === "error" ? (
        <div className={styles["state"]} data-testid="feed-error">
          <p className={styles["stateTitle"]}>The feed spilled.</p>
          <p className={styles["stateText"]}>We couldn't load the bowls just now.</p>
          <button type="button" className={`${styles["primary"]} frame-pill`} onClick={feed.retry}>
            Try again
          </button>
        </div>
      ) : feed.status === "ready" && feed.items.length === 0 ? (
        <div className={styles["state"]} data-testid="feed-empty">
          <div className={styles["emptyBowl"]} aria-hidden="true">
            <BowlThumb bowl={null} sauces={[]} />
          </div>
          {narrowed ? (
            <>
              <p className={styles["stateTitle"]}>Nothing matches yet.</p>
              <p className={styles["stateText"]}>Try fewer filters, or post the first one.</p>
              <button
                type="button"
                className={`${styles["primary"]} frame-pill`}
                data-testid="feed-clear"
                onClick={clearAll}
              >
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p className={styles["stateTitle"]}>The feed is empty.</p>
              <p className={styles["stateText"]}>Build a bowl and be the first to post it.</p>
              <Link
                to={ROUTES.build}
                className={`${styles["primary"]} frame-pill`}
                data-testid="feed-build"
              >
                Build your bowl
              </Link>
            </>
          )}
        </div>
      ) : (
        <ul
          ref={list}
          className={styles["list"]}
          data-testid="feed-list"
          aria-busy={feed.status === "loading" || more === "loading"}
          aria-label="Bowls"
        >
          {feed.status === "loading"
            ? Array.from({ length: SKELETONS }, (_, i) => <Skeleton key={i} />)
            : feed.items.map((item) => <FeedCard key={item.id} item={item} />)}
        </ul>
      )}
      {feed.status === "ready" && feed.items.length > 0 && (
        <div className={styles["more"]}>
          {cursor ? (
            <>
              <div ref={sentinel} className={styles["sentinel"]} />
              {more === "error" && <p className={styles["stateText"]}>That page didn't load.</p>}
              <button
                type="button"
                className={`${styles["secondary"]} frame-pill`}
                data-testid="feed-more"
                disabled={more === "loading"}
                onClick={loadMore}
              >
                {more === "loading" ? (
                  <LoadingMark />
                ) : more === "error" ? (
                  "Try again"
                ) : (
                  "Load more"
                )}
              </button>
            </>
          ) : (
            <p className={styles["stateText"]} data-testid="feed-end">
              You've reached the bottom of the bowl.
            </p>
          )}
        </div>
      )}
      <Sheet
        id="feed-filters"
        label="Filters"
        open={overlay === "filters"}
        onClose={() => {
          setOverlay(null);
        }}
      >
        <div className={styles["sheet"]}>
          <div className={styles["sheetHead"]}>
            <h2 className={styles["sheetTitle"]}>Filters</h2>
            <button
              type="button"
              className={styles["textButton"]}
              disabled={filterCount === 0}
              data-testid="feed-filters-clear"
              onClick={() => {
                setFilters(NO_FILTERS);
              }}
            >
              Clear all
            </button>
          </div>
          <FilterChips
            filters={filters}
            onFilters={setFilters}
            testId="feed-filters"
            layout="stacked"
          />
          <button
            type="button"
            className={`${styles["primary"]} frame-pill`}
            data-testid="feed-filters-done"
            onClick={() => {
              setOverlay(null);
            }}
          >
            Show bowls
          </button>
        </div>
      </Sheet>
    </div>
  );
}
