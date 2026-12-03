// Filters (C5): one shared value for the whole app, persisted to sbc:v1:filters. A module store
// with useSyncExternalStore, so the filter bar, the sheet and the cards never disagree.
import { useSyncExternalStore } from "react";
import { ALLERGENS, STORAGE_KEYS } from "../contracts/constants.ts";
import type { Allergen, Filters } from "../contracts/domain.ts";
import { getPlatform } from "../platform/index.ts";

const KEY = STORAGE_KEYS.local.filters;
const DEFAULT: Filters = { diet: "all", freeOf: [] };
const DIETS: readonly Filters["diet"][] = ["all", "vegan", "vegetarian"];

// Stored filters may be an old shape or hand-edited; keep what is still meaningful.
function sanitize(x: unknown): Filters {
  if (typeof x !== "object" || x === null) return DEFAULT;
  const o = x as Record<string, unknown>;
  const diet = DIETS.find((d) => d === o["diet"]) ?? "all";
  const list = Array.isArray(o["freeOf"]) ? (o["freeOf"] as unknown[]) : [];
  const freeOf = ALLERGENS.filter((a: Allergen) => list.includes(a));
  return { diet, freeOf };
}

let current: Filters | undefined;
const listeners = new Set<() => void>();

function snapshot(): Filters {
  current ??= sanitize(getPlatform().storage.get<unknown>("local", KEY));
  return current;
}

function serverSnapshot(): Filters {
  return DEFAULT;
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function setFilters(f: Filters): void {
  current = sanitize(f);
  getPlatform().storage.set("local", KEY, current);
  for (const l of listeners) l();
}

export function useFilters(): [Filters, (f: Filters) => void] {
  return [useSyncExternalStore(subscribe, snapshot, serverSnapshot), setFilters];
}
