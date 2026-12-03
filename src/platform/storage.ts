// Contract C10 storage adapter on Web Storage. Every call is guarded: private mode, a blocked
// origin or a full quota throws, and the app must keep working, so a refused write lives in memory
// for this page. Node (the contract tests) has no window, so it runs on memory alone.
import type { StorageAdapter, StorageArea } from "./types.ts";

function webStorage(area: StorageArea): Storage | null {
  try {
    const w = (globalThis as { window?: Window }).window;
    if (!w) return null;
    return area === "local" ? w.localStorage : w.sessionStorage;
  } catch {
    return null;
  }
}

function parse(raw: string | null | undefined): unknown {
  if (raw == null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function createStorage(): StorageAdapter {
  // JSON strings, like Web Storage, so callers never share a live reference. Holds only what Web
  // Storage refused, which is newer than anything Web Storage still has under that key.
  const memory: Record<StorageArea, Map<string, string>> = {
    local: new Map(),
    session: new Map(),
  };

  return {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- C10 signature
    get<T>(area: StorageArea, key: string): T | null {
      const held = memory[area].get(key);
      if (held !== undefined) return parse(held) as T | null;
      try {
        return parse(webStorage(area)?.getItem(key)) as T | null;
      } catch {
        return null;
      }
    },
    set(area, key, v) {
      let raw;
      try {
        // undefined, functions and symbols stringify to undefined, despite the lib type.
        raw = JSON.stringify(v) as string | undefined;
      } catch {
        return false;
      }
      if (raw === undefined) return false;
      const store = webStorage(area);
      if (store) {
        try {
          store.setItem(key, raw);
          memory[area].delete(key);
          return true;
        } catch {
          // Quota or private mode: keep it for this page and tell the caller it did not persist.
          memory[area].set(key, raw);
          return false;
        }
      }
      memory[area].set(key, raw);
      return true;
    },
    remove(area, key) {
      memory[area].delete(key);
      try {
        webStorage(area)?.removeItem(key);
      } catch {
        // Nothing stored there that this page can reach, so nothing to remove.
      }
    },
  };
}
