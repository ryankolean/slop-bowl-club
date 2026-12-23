// Which bowls are near the viewport (T71): one IntersectionObserver for every bowl on the page, so a
// long list costs one observer, and none once the last bowl is gone.
import { useEffect, useState, type RefObject } from "react";

/** How far past the edge a bowl counts as near: about a phone's half screen of rows. */
const AHEAD = "400px 0px";

const listeners = new Map<Element, (near: boolean) => void>();
let observer: IntersectionObserver | null = null;

function watch(el: Element, onChange: (near: boolean) => void): () => void {
  listeners.set(el, onChange);
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) listeners.get(e.target)?.(e.isIntersecting);
    },
    // Pages scroll inside the shell's `main`. A margin only grows the observer's own root, so with
    // the viewport as root a row would not count as near until it had already scrolled into view.
    { root: el.closest("main"), rootMargin: AHEAD },
  );
  observer.observe(el);
  return () => {
    listeners.delete(el);
    observer?.unobserve(el);
    if (listeners.size > 0) return;
    observer?.disconnect();
    observer = null;
  };
}

/** True while the element is near the viewport, and always where there is no observer. */
export function useNearViewport(ref: RefObject<Element | null>): boolean {
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    return watch(el, setNear);
  }, [ref]);
  return near;
}
