// Modal behavior shared by Sheet and Popover (spec, Focus management): focus moves in on open, Tab
// and Shift+Tab wrap inside the panel, Esc closes, and focus returns to the opener on close. It
// lets go the moment `active` turns false, so focus is back before the exit animation ends.
import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function focusables(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.closest("[inert]"),
  );
}

// Safari does not focus a button on click, so a tapped opener is not document.activeElement. The
// last pressed control stands in for it.
let pressed: HTMLElement | null = null;
let tracking = false;

function trackPresses(): void {
  if (tracking) return;
  tracking = true;
  document.addEventListener(
    "pointerdown",
    (e) => {
      pressed = e.target instanceof Element ? e.target.closest<HTMLElement>(FOCUSABLE) : null;
    },
    true,
  );
}

function currentOpener(): HTMLElement | null {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) return active;
  return pressed?.isConnected ? pressed : null;
}

export function useModal(
  panelRef: RefObject<HTMLElement | null>,
  active: boolean,
  onClose: () => void,
): void {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(trackPresses, []);

  useEffect(() => {
    const panel = panelRef.current;
    if (!active || !panel) return;
    const opener = currentOpener();
    (focusables(panel)[0] ?? panel).focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables(panel);
      const first = items[0];
      const last = items.at(-1);
      const at = document.activeElement;
      if (!first || !last) {
        e.preventDefault();
        panel.focus();
      } else if (e.shiftKey && (at === first || at === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first.focus();
      }
    };
    panel.addEventListener("keydown", onKey);
    return () => {
      panel.removeEventListener("keydown", onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, [active, panelRef]);
}
