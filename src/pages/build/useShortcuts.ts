// Builder keyboard shortcuts (spec, Desktop and keyboard): 1 to 4 jump to a step, N next, R reveal
// when ready, M toggles sound, ? shows the list. Esc is the open panel's or popover's own (Sheet,
// Popover and the sauce pane close on it). Single keys are ignored while typing and can be turned
// off from the list (WCAG 2.1.4); the setting lives in sbc:v1:shortcuts.
import { useCallback, useEffect, useRef, useState } from "react";
import { STORAGE_KEYS } from "../../contracts/constants.ts";
import { getPlatform } from "../../platform/index.ts";

const KEY = STORAGE_KEYS.local.shortcuts;

export type Shortcut = { keys: string; label: string };

export const SHORTCUTS: readonly Shortcut[] = [
  { keys: "1 to 4", label: "Jump to a step" },
  { keys: "N", label: "Next step" },
  { keys: "R", label: "Reveal, once the bowl is ready" },
  { keys: "Esc", label: "Close a panel or popover" },
  { keys: "M", label: "Sound on or off" },
  { keys: "?", label: "Show this list" },
];

export type ShortcutCommand =
  | { type: "step"; index: number }
  | { type: "next" }
  | { type: "reveal" }
  | { type: "sound" }
  | { type: "list" };

/** The command a key press asks for, or null when the key is not a shortcut. */
export function commandFor(key: string): ShortcutCommand | null {
  if (key >= "1" && key <= "4" && key.length === 1) return { type: "step", index: Number(key) - 1 };
  switch (key.toLowerCase()) {
    case "n":
      return { type: "next" };
    case "r":
      return { type: "reveal" };
    case "m":
      return { type: "sound" };
    case "?":
      return { type: "list" };
    default:
      return null;
  }
}

/** True when the key goes to a text field, so a single-key shortcut must not take it. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (!(target instanceof HTMLInputElement)) return false;
  return !["button", "checkbox", "radio", "range", "reset", "submit"].includes(target.type);
}

function readEnabled(): boolean {
  return getPlatform().storage.get<boolean>("local", KEY) !== false;
}

export type ShortcutsOptions = {
  /** False while a sheet, popover or the shortcut list is open: keys belong to it. */
  active: boolean;
  onCommand: (c: ShortcutCommand) => void;
};

export type Shortcuts = {
  enabled: boolean;
  setEnabled: (on: boolean) => void;
  /** Set by the first key press on the page; the shortcut hint shows only after it. */
  pressed: boolean;
};

export function useShortcuts({ active, onCommand }: ShortcutsOptions): Shortcuts {
  const [enabled, setEnabledState] = useState(readEnabled);
  const [pressed, setPressed] = useState(false);
  // The listener stays put; the latest options are read when a key arrives.
  const latest = useRef({ active, onCommand, enabled });
  useEffect(() => {
    latest.current = { active, onCommand, enabled };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      setPressed(true);
      const { active: on, onCommand: run, enabled: allowed } = latest.current;
      if (!on || !allowed || e.defaultPrevented || e.repeat) return;
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const command = commandFor(e.key);
      if (!command) return;
      e.preventDefault();
      run(command);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const setEnabled = useCallback((on: boolean) => {
    getPlatform().storage.set("local", KEY, on);
    setEnabledState(on);
  }, []);

  return { enabled, setEnabled, pressed };
}
