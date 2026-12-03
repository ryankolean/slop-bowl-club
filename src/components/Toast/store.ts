// A single toast slot outside React, so `src/share` can call toast() without rendering anything
// (C9 import boundary). ToastHost reads it with useSyncExternalStore.
import type { ToastOptions } from "../../contracts/ui.ts";

export type ToastEntry = ToastOptions & { id: number };

let current: ToastEntry | null = null;
let seq = 0;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

/** Shows a toast. One at a time: the newest replaces the one on screen. */
export function toast(o: ToastOptions): void {
  seq += 1;
  current = { ...o, id: seq };
  emit();
}

/** Removes the toast with this id if it is still the one on screen. */
export function dismissToast(id: number): void {
  if (current?.id !== id) return;
  current = null;
  emit();
}

/** Removes whatever toast is showing (route changes, tests). */
export function clearToast(): void {
  if (!current) return;
  current = null;
  emit();
}

export function currentToast(): ToastEntry | null {
  return current;
}

export function subscribeToast(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
