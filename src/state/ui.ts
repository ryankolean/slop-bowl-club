// Contract C5 safe-fake stub. Ownership passes to T17, which pushes history through src/platform
// and deletes __STUB__.
import { useState } from "react";
import type { Overlay } from "./types.ts";

export const __STUB__ = true;

export function useOverlay(): [Overlay, (o: Overlay) => void] {
  return useState<Overlay>(null);
}
