// The shortcut list (spec, Desktop and keyboard): opened by "?" or by the step row's "Shortcuts"
// button, which shows only after the first key press. It holds the off-switch for single-key
// shortcuts (WCAG 2.1.4), so turning them off never loses the way back.
import type { Ref, RefObject } from "react";
import { Popover } from "../../components/Popover/index.ts";
import { SHORTCUTS } from "./useShortcuts.ts";
import styles from "./ShortcutList.module.css";

export type ShortcutButtonProps = { onOpen: () => void; ref?: Ref<HTMLButtonElement> };

export function ShortcutButton({ onOpen, ref }: ShortcutButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      className={styles["open"]}
      aria-haspopup="dialog"
      data-testid="shortcut-list-open"
      onClick={onOpen}
    >
      Shortcuts
    </button>
  );
}

export type ShortcutListProps = {
  open: boolean;
  anchor: RefObject<HTMLElement | null>;
  enabled: boolean;
  onEnabled: (on: boolean) => void;
  onClose: () => void;
};

export function ShortcutList({ open, anchor, enabled, onEnabled, onClose }: ShortcutListProps) {
  return (
    <Popover
      id="shortcut-list"
      open={open}
      label="Keyboard shortcuts"
      anchor={anchor}
      onClose={onClose}
    >
      <div className={styles["panel"]} data-testid="shortcut-list">
        <div className={styles["head"]}>
          <h2 className={styles["title"]}>Keyboard shortcuts</h2>
          <button
            type="button"
            className={styles["close"]}
            data-testid="shortcut-list-close"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <dl className={styles["list"]}>
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className={styles["row"]}>
              <dt>
                <kbd className={styles["key"]}>{s.keys}</kbd>
              </dt>
              <dd className={styles["label"]}>{s.label}</dd>
            </div>
          ))}
        </dl>
        <label className={styles["toggle"]}>
          <input
            type="checkbox"
            checked={enabled}
            data-testid="shortcut-list-toggle"
            onChange={(e) => {
              onEnabled(e.currentTarget.checked);
            }}
          />
          Single-key shortcuts
        </label>
      </div>
    </Popover>
  );
}
