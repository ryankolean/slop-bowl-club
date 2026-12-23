// N01 A and B: one card on My bowls (never a popup) that keeps the club on the home screen. On
// Chromium the button opens the saved install prompt; Safari on iPhone has no install API, so it
// opens the 3 Add to Home Screen steps instead. "Not now" hides it for 30 days (the page decides).
import { useEffect, useRef, useState } from "react";
import { getPlatform } from "../../platform/index.ts";
import { Sheet } from "../Sheet/index.ts";
import styles from "./InstallCard.module.css";

export type InstallCardProps = {
  /** iPhone or iPad: the button opens the steps sheet instead of a prompt. */
  ios: boolean;
  onInstall: () => void;
  onNotNow: () => void;
};

const STEPS = ["Tap Share", 'Scroll and tap "Add to Home Screen"', "Tap Add"] as const;

export function InstallCard({ ios, onInstall, onNotNow }: InstallCardProps) {
  const [steps, setSteps] = useState(false);
  // Our history entry for the open sheet, so Back closes it first (spec, Navigation and history).
  const entry = useRef(false);

  // The card can leave while its sheet is open (Not now elsewhere, a bowl removed); its history
  // entry goes with it, so the next Back is not swallowed by a sheet nobody sees.
  useEffect(
    () => () => {
      if (!entry.current) return;
      entry.current = false;
      getPlatform().history.pop();
    },
    [],
  );

  const openSteps = () => {
    entry.current = true;
    getPlatform().history.push("sheet", () => {
      entry.current = false;
      setSteps(false);
    });
    setSteps(true);
  };
  const closeSteps = () => {
    if (entry.current) {
      entry.current = false;
      getPlatform().history.pop();
    }
    setSteps(false);
  };

  return (
    <section
      className={`${styles["card"]} frame-card`}
      data-testid="install-card"
      aria-labelledby="install-title"
    >
      <h3 id="install-title" className={styles["title"]}>
        Keep the club on your home screen
      </h3>
      <p className={styles["text"]}>
        Opens full screen, like an app. Your bowls stay on this phone.
      </p>
      <div className={styles["actions"]}>
        <button
          type="button"
          className={`${styles["add"]} frame-pill`}
          data-testid="install-card-add"
          onClick={ios ? openSteps : onInstall}
        >
          Add to home screen
        </button>
        <button
          type="button"
          className={styles["later"]}
          data-testid="install-card-not-now"
          onClick={onNotNow}
        >
          Not now
        </button>
      </div>
      {ios && (
        <Sheet id="install" open={steps} label="Add to your home screen" onClose={closeSteps}>
          <div className={styles["sheet"]}>
            <h2 className={styles["sheetTitle"]}>Add to your home screen</h2>
            <ol className={styles["steps"]}>
              {STEPS.map((s, i) => (
                <li key={s} className={`${styles["step"]} frame-slot`}>
                  <span className={`${styles["num"]} frame-circle`} aria-hidden="true">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
            <button
              type="button"
              className={`${styles["gotIt"]} frame-pill`}
              data-testid="install-card-got-it"
              onClick={closeSteps}
            >
              Got it
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
