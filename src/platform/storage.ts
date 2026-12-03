// Contract C10 safe-fake stub: in-memory storage. Ownership passes to T17, which backs it with
// localStorage and sessionStorage (memory fallback on throw) and deletes __STUB__.
import type { StorageAdapter, StorageArea } from "./types.ts";

export const __STUB__ = true;

export function createStorage(): StorageAdapter {
  // JSON strings, like Web Storage, so callers never share a live reference with the store.
  const areas: Record<StorageArea, Map<string, string>> = { local: new Map(), session: new Map() };
  return {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- C10 signature
    get<T>(area: StorageArea, key: string): T | null {
      const raw = areas[area].get(key);
      return raw === undefined ? null : (JSON.parse(raw) as T);
    },
    set(area, key, v) {
      try {
        // undefined, functions and symbols stringify to undefined, despite the lib type.
        const raw = JSON.stringify(v) as string | undefined;
        if (raw === undefined) return false;
        areas[area].set(key, raw);
        return true;
      } catch {
        return false;
      }
    },
    remove(area, key) {
      areas[area].delete(key);
    },
  };
}
