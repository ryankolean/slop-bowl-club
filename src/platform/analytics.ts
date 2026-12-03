// Contract C10 analytics (T34). Product events are collected per page view, each name once, and
// flushed in a single sendBeacon("/api/events") on pagehide. Failures are silent (console only).
import { EVENT_NAMES, type EventName } from "../contracts/constants.ts";
import type { AnalyticsAdapter } from "./types.ts";

export interface AnalyticsEnv {
  addEventListener?: (type: "pagehide", listener: () => void) => void;
  navigator?: { sendBeacon?: (url: string, data: Blob) => boolean };
}

const ENDPOINT = "/api/events";
// The server rejects bigger batches (C11 EventsBody: 1 to 20 names).
const MAX_NAMES = 20;
const ALLOWED: ReadonlySet<string> = new Set(EVENT_NAMES.client);

export function createAnalytics(env: AnalyticsEnv = globalThis): AnalyticsAdapter {
  const pending = new Set<EventName>();

  // pagehide, not unload: it fires on mobile and on back-forward cache entry. A restored page is a
  // new page view, so the set is cleared after every flush.
  function flush(): void {
    if (pending.size === 0) return;
    const names = [...pending];
    pending.clear();
    try {
      const body = new Blob([JSON.stringify({ names })], { type: "application/json" });
      if (env.navigator?.sendBeacon?.(ENDPOINT, body) !== true) {
        console.warn("analytics: beacon not queued");
      }
    } catch (err) {
      console.warn("analytics: beacon failed", err);
    }
  }

  const active =
    typeof env.addEventListener === "function" && typeof env.navigator?.sendBeacon === "function";
  if (active) env.addEventListener?.("pagehide", flush);

  return {
    track(name) {
      if (!active || !ALLOWED.has(name) || pending.size >= MAX_NAMES) return;
      pending.add(name);
    },
  };
}
