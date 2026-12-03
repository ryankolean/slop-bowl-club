// The open overlay (C5): one at a time across the app. Opening one pushes a history entry, so phone
// Back and the iOS edge swipe close it first (spec, Navigation and history). Switching between
// overlays keeps that one entry; closing from the UI (scrim, Esc, swipe) pops it.
import { useSyncExternalStore } from "react";
import { getPlatform } from "../platform/index.ts";
import type { Overlay } from "./types.ts";

let current: Overlay = null;
// The open history entry's id; null when no entry of ours is on the stack.
let entry: number | null = null;
let nextEntry = 0;
const listeners = new Set<() => void>();

function emit(o: Overlay): void {
  if (o === current) return;
  current = o;
  for (const l of listeners) l();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function snapshot(): Overlay {
  return current;
}

function serverSnapshot(): Overlay {
  return null;
}

function setOverlay(o: Overlay): void {
  if (o !== null && entry === null) {
    const id = nextEntry++;
    entry = id;
    // Back popped our entry: close without popping again.
    getPlatform().history.push("sheet", () => {
      if (entry !== id) return;
      entry = null;
      emit(null);
    });
  } else if (o === null && entry !== null) {
    entry = null;
    getPlatform().history.pop();
  }
  emit(o);
}

export function useOverlay(): [Overlay, (o: Overlay) => void] {
  return [useSyncExternalStore(subscribe, snapshot, serverSnapshot), setOverlay];
}
