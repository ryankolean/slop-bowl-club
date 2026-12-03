// F01 header: logo (home), My bowls, sound. Installed to the home screen there is no browser Back,
// so a back arrow shows on every route except the landing (spec, Navigation and history; N01).
import { useState } from "react";
import { ROUTES } from "../../contracts/constants.ts";
import { getPlatform } from "../../platform/index.ts";
import { Link, useRoute } from "../../router.ts";
import { useFlags } from "../Shell/flags.ts";
import styles from "./Header.module.css";

export function Header() {
  const route = useRoute();
  const flags = useFlags();
  const { audio, history } = getPlatform();
  const [soundOn, setSoundOn] = useState(() => !audio.muted());
  const standalone = flags.standalone ?? history.standalone();
  const showBack = standalone && route.path !== ROUTES.home;

  return (
    <header className={styles["header"]} data-testid="header">
      {showBack && (
        <button
          type="button"
          className={styles["icon"]}
          aria-label="Back"
          data-testid="header-back"
          onClick={() => {
            window.history.back();
          }}
        >
          <span aria-hidden="true">←</span>
        </button>
      )}
      <h1 className={styles["title"]}>
        <Link to={ROUTES.home} className={styles["logo"]} data-testid="header-logo">
          Slop Bowl Club
        </Link>
      </h1>
      <nav className={styles["actions"]} aria-label="App">
        <Link
          to={ROUTES.myBowls}
          className={styles["icon"]}
          aria-label="My bowls"
          data-testid="header-my"
        >
          <span aria-hidden="true">My</span>
        </Link>
        <button
          type="button"
          className={styles["icon"]}
          aria-label="Sound"
          aria-pressed={soundOn}
          data-testid="header-sound"
          onClick={() => {
            const next = !soundOn;
            audio.setMuted(!next);
            setSoundOn(next);
          }}
        >
          <span aria-hidden="true" className={soundOn ? undefined : styles["muted"]}>
            ♪
          </span>
        </button>
      </nav>
    </header>
  );
}
