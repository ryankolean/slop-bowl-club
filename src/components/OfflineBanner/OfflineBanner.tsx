// W20 B: a banner under the header while offline (spec: Empty, loading and error states). Mounted
// by T30 under the header. The polite live region stays mounted so going offline is announced.
import { useSyncExternalStore } from "react";
import styles from "./OfflineBanner.module.css";

export type OfflineBannerProps = {
  /** Forces the banner on, for the fixture flag `offline`. */
  offline?: boolean;
};

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const isOffline = (): boolean => !navigator.onLine;

export function OfflineBanner({ offline = false }: OfflineBannerProps) {
  const browserOffline = useSyncExternalStore(subscribe, isOffline, () => false);
  const show = offline || browserOffline;
  return (
    <div role="status" aria-live="polite" data-testid="offline-region">
      {show ? (
        <p className={styles["banner"]} data-testid="offline-banner">
          <span className={`${styles["box"]} frame-pill`}>
            You're offline. Building still works; sharing waits for a connection.
          </span>
        </p>
      ) : null}
    </div>
  );
}
