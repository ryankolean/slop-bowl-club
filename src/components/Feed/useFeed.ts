// Loads the feed for one query and pages it with the keyset cursor. A new query starts over and
// drops any answer still in flight for the old one, so a fast sort switch never shows stale cards.
import { useCallback, useEffect, useRef, useState } from "react";
import type { FeedItem, FeedQuery } from "../../contracts/api.ts";
import type { ProteinFamily } from "../../contracts/domain.ts";
import { loadBoard, loadFeed, type FeedWindow } from "./api.ts";

export type FeedQueryBase = Omit<FeedQuery, "cursor">;

export type FeedState = {
  status: "loading" | "ready" | "error";
  items: FeedItem[];
  cursor: string | null;
  /** The next page: idle, on its way, or failed (the list stays, with Try again). */
  more: "idle" | "loading" | "error";
  /** Bumps on every new query, so motion can tell a fresh list from an appended page. */
  generation: number;
};

type Tagged = FeedState & { tag: string };

const START = { status: "loading", items: [], cursor: null, more: "idle" } as const;

const isAbort = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";

export function useFeed(query: FeedQueryBase): FeedState & {
  loadMore: () => void;
  retry: () => void;
} {
  const key = JSON.stringify(query);
  const [attempt, setAttempt] = useState(0);
  const tag = `${String(attempt)}:${key}`;
  const [state, setState] = useState<Tagged>({ ...START, items: [], generation: 0, tag });
  // A new query (or a retry) resets during render, so no frame shows the old list as current.
  if (state.tag !== tag) setState({ ...START, items: [], generation: state.generation + 1, tag });
  // The page in flight, so a second "Load more" waits and a page for an old query is dropped.
  const busy = useRef<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    loadFeed(JSON.parse(key) as FeedQueryBase, ctrl.signal).then(
      (res) => {
        if (ctrl.signal.aborted) return;
        setState((s) =>
          s.tag === tag ? { ...s, status: "ready", items: res.items, cursor: res.cursor } : s,
        );
      },
      (e: unknown) => {
        if (ctrl.signal.aborted || isAbort(e)) return;
        setState((s) => (s.tag === tag ? { ...s, status: "error" } : s));
      },
    );
    return () => {
      ctrl.abort();
    };
  }, [key, tag]);

  const cursor = state.cursor;
  const loadMore = useCallback(() => {
    if (!cursor || busy.current === tag) return;
    busy.current = tag;
    setState((s) => ({ ...s, more: "loading" }));
    const done = () => {
      if (busy.current === tag) busy.current = null;
    };
    loadFeed({ ...(JSON.parse(key) as FeedQueryBase), cursor }).then(
      (res) => {
        done();
        setState((s) => {
          if (s.tag !== tag) return s;
          const seen = new Set(s.items.map((i) => i.id));
          return {
            ...s,
            items: [...s.items, ...res.items.filter((i) => !seen.has(i.id))],
            cursor: res.cursor,
            more: "idle",
          };
        });
      },
      () => {
        done();
        setState((s) => (s.tag === tag ? { ...s, more: "error" } : s));
      },
    );
  }, [cursor, key, tag]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  const { status, items, more, generation } = state;
  return { status, items, cursor, more, generation, loadMore, retry };
}

export type BoardState = { status: "loading" | "ready" | "error"; items: FeedItem[] };

/** The family's leaderboard (top 10), or null when no family is picked. */
export function useBoard(family: ProteinFamily | undefined, window: FeedWindow): BoardState | null {
  const tag = `${family ?? ""}:${window}`;
  const [state, setState] = useState<BoardState & { tag: string }>({
    status: "loading",
    items: [],
    tag,
  });
  if (state.tag !== tag) setState({ status: "loading", items: [], tag });

  useEffect(() => {
    if (!family) return;
    const ctrl = new AbortController();
    loadBoard(family, window, ctrl.signal).then(
      (res) => {
        if (!ctrl.signal.aborted) setState({ status: "ready", items: res.items, tag });
      },
      (e: unknown) => {
        if (!ctrl.signal.aborted && !isAbort(e)) setState({ status: "error", items: [], tag });
      },
    );
    return () => {
      ctrl.abort();
    };
  }, [family, window, tag]);
  return family ? { status: state.status, items: state.items } : null;
}
