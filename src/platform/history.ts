// Contract C10 safe-fake stub: keeps its own stack and only calls onPop, never touching the
// browser history. Ownership passes to T21a, which uses pushState, replaceState and popstate,
// and deletes __STUB__.
import type { HistoryAdapter } from "./types.ts";

export const __STUB__ = true;

export function createHistory(): HistoryAdapter {
  const stack: (() => void)[] = [];
  return {
    push(_kind, onPop) {
      stack.push(onPop);
    },
    pop() {
      stack.pop()?.();
    },
    replaceStep: () => undefined,
    standalone: () => false,
  };
}
