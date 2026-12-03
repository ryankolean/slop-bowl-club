// Deselecting animates the item out (spec, Steps and selection rules): a removed pick stays drawn
// where it was until the C7 `exit(key)` resolves, then goes. If it comes back first (Undo), the
// returning pick replaces it.
import { useEffect, useRef, useState } from "react";
import { exit } from "../../motion/registry.ts";
import type { BowlItem } from "./items.ts";

export function useLeaving(items: BowlItem[]): BowlItem[] {
  const [prev, setPrev] = useState(items);
  const [leaving, setLeaving] = useState<BowlItem[]>([]);
  const started = useRef(new Set<BowlItem>());

  // Adjusted during render, so the removed pick never misses a frame.
  if (prev !== items) {
    const keys = new Set(items.map((i) => i.key));
    const gone = prev.filter((p) => !keys.has(p.key));
    const goneKeys = new Set(gone.map((g) => g.key));
    setPrev(items);
    setLeaving((l) => [...l.filter((x) => !keys.has(x.key) && !goneKeys.has(x.key)), ...gone]);
  }

  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    for (const item of leaving) {
      if (started.current.has(item)) continue;
      started.current.add(item);
      void exit(item.key).then(() => {
        started.current.delete(item);
        if (mounted.current) setLeaving((l) => l.filter((x) => x !== item));
      });
    }
  }, [leaving]);

  return leaving;
}
