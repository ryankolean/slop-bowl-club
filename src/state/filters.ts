// Contract C5 safe-fake stub. Ownership passes to T17, which persists to sbc:v1:filters and deletes __STUB__.
import { useState } from "react";
import type { Filters } from "../contracts/domain.ts";

export const __STUB__ = true;

export function useFilters(): [Filters, (f: Filters) => void] {
  return useState<Filters>({ diet: "all", freeOf: [] });
}
