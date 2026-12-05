// Contract C10 history adapter on the browser History API (spec, Navigation and history). Each open
// overlay or Reveal owns one pushState entry, so phone Back and the iOS edge swipe close the top
// one first. A UI close (scrim, Esc, swipe) goes back itself; that popstate is ours and is
// swallowed, so onPop runs only on a real Back. Node (the contract tests) has no window: entries
// then live in memory and nothing ever pops them.
import type { BuilderStep } from "../contracts/domain.ts";
import type { HistoryAdapter } from "./types.ts";

type Kind = "sheet" | "reveal";
type Entry = { id: number; onPop: () => void };
type Marker = { session: string; id: number; kind: Kind };

const KEY = "sbc";

// Every `history.back()` the app has made to close an overlay from inside (Esc, a scrim tap, the
// swipe), so `src/motion/navigation.ts` can match each to the traverse it causes and leave motion
// running there, while a user Back or Forward still finishes it (T25e, SUMMIT-538).
let ownBacksIssued = 0;

/** How many own Backs this page load has started. Traverses land in the order they start. */
export function ownBackCount(): number {
  return ownBacksIssued;
}

function browser(): Window | null {
  return (globalThis as { window?: Window }).window ?? null;
}

function record(state: unknown): Record<string, unknown> {
  return typeof state === "object" && state !== null ? (state as Record<string, unknown>) : {};
}

// The entry id in `state` when it belongs to this page load, otherwise null.
function ourId(state: unknown, session: string): number | null {
  const m = record(state)[KEY];
  if (typeof m !== "object" || m === null) return null;
  const { session: s, id } = m as Partial<Marker>;
  return s === session && typeof id === "number" ? id : null;
}

export function createHistory(): HistoryAdapter {
  const w = browser();
  // Entries from an earlier page load (the History API keeps them across reloads) never match.
  const session = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const stack: Entry[] = [];
  let nextId = 0;
  // popstate events caused by our own history.back() calls.
  let ownBacks = 0;

  w?.addEventListener("popstate", (e: PopStateEvent) => {
    if (ownBacks > 0) {
      ownBacks--;
      return;
    }
    // The browser landed below every entry whose id is higher than the one it now shows.
    const landed = ourId(e.state, session);
    for (let top = stack.at(-1); top && (landed === null || top.id > landed); top = stack.at(-1)) {
      stack.pop();
      top.onPop();
    }
  });

  return {
    push(kind, onPop) {
      const id = nextId++;
      stack.push({ id, onPop });
      if (!w) return;
      const marker: Marker = { session, id, kind };
      try {
        w.history.pushState({ ...record(w.history.state), [KEY]: marker }, "");
      } catch {
        // A sandboxed frame can refuse pushState; the overlay still works, Back just leaves.
      }
    },
    pop() {
      const top = stack.pop();
      if (!top || !w) return;
      if (ourId(w.history.state, session) !== top.id) return;
      ownBacks++;
      ownBacksIssued++;
      w.history.back();
    },
    replaceStep(step: BuilderStep) {
      if (!w) return;
      try {
        w.history.replaceState({ ...record(w.history.state), step }, "");
      } catch {
        // Same as pushState: the step just is not restored on Back.
      }
    },
    standalone() {
      if (!w) return false;
      try {
        const nav = w.navigator as Navigator & { standalone?: boolean };
        return w.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
      } catch {
        return false;
      }
    },
  };
}
