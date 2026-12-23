// `/` (C9, T38; spec Goals 10, Layout, Interruptibility; W01, D03). The headline and the actions
// paint first and are the LCP element; the hero bowl builds itself after first paint. A tap on
// empty space finishes the hero, never a tap on a button or link. Surprise me loads a bowl that
// respects the saved filters and lands on its Reveal. My bowls shows only once something is saved.
// The archetype links and the About footer link live here, so T41 and T42 never edit this page.
import { useRef, useState, type MouseEvent } from "react";
import { Hero, pickHeroArchetype, type HeroHandle } from "../components/Hero/index.ts";
import { BowlPicture } from "../components/MyBowls/BowlPicture.tsx";
import { ROUTES } from "../contracts/constants.ts";
import { ARCHETYPES } from "../data/index.ts";
import { surpriseBowl } from "../lib/surprise.ts";
import { Link, useNavigate } from "../router.ts";
import { useFilters } from "../state/filters.ts";
import { listBowls } from "../state/myBowls.ts";
import { useBowl } from "../state/store.tsx";
import styles from "./Landing.module.css";

const MINUTE_MS = 60_000;
// Controls a tap on the page must leave alone (spec, Interruptibility: never the buttons).
const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role=button], [role=link], [tabindex]";

export default function Landing() {
  const { dispatch } = useBowl();
  const [filters] = useFilters();
  const navigate = useNavigate();
  const hero = useRef<HeroHandle>(null);
  const page = useRef<HTMLElement>(null);
  // Seeded from the load time to the minute: a different archetype from one visit to the next, and
  // one fixed archetype under the visual harness, whose clock starts at a fixed time and runs on.
  const [archetype] = useState(() => pickHeroArchetype(Math.floor(Date.now() / MINUTE_MS)));
  const [saved] = useState(() => listBowls().length);

  // A click, not pointerdown: a swipe that scrolls the page is not a tap and lets the build run.
  const onClick = (e: MouseEvent<HTMLElement>) => {
    const control = e.target instanceof Element ? e.target.closest(INTERACTIVE) : null;
    if (control && e.currentTarget.contains(control)) return;
    hero.current?.finish();
  };

  const surprise = () => {
    const { bowl } = surpriseBowl(filters, Math.random);
    dispatch({ type: "load", bowl, source: "surprise", reveal: true });
    navigate(ROUTES.build);
  };

  return (
    <section ref={page} className={styles["page"]} data-testid="page-landing" onClick={onClick}>
      <div className={styles["intro"]}>
        <h2 className={styles["title"]} data-testid="landing-title">
          Build your bowl.
        </h2>
        <p className={styles["lede"]}>Base. Protein. Veggies. A sauce you mix yourself.</p>
      </div>
      <div className={styles["hero"]}>
        <Hero
          archetype={archetype}
          ref={hero}
          onSkipped={() => {
            page.current?.querySelector<HTMLElement>('[data-testid="landing-build"]')?.focus();
          }}
        />
      </div>
      <div className={styles["actions"]}>
        <Link
          to={ROUTES.build}
          className={`${styles["action"]} frame-pill`}
          data-primary="true"
          data-testid="landing-build"
        >
          Build your bowl
        </Link>
        <button
          type="button"
          className={`${styles["action"]} frame-pill`}
          data-testid="landing-surprise"
          onClick={surprise}
        >
          Surprise me
        </button>
        {saved > 0 && (
          <Link
            to={ROUTES.myBowls}
            className={`${styles["action"]} frame-pill`}
            data-variant="my"
            data-testid="landing-my"
          >
            {`My bowls (${String(saved)})`}
          </Link>
        )}
      </div>
      <nav className={styles["popular"]} aria-labelledby="landing-popular">
        <h3 className={styles["popularTitle"]} id="landing-popular">
          Popular bowls
        </h3>
        <ul className={styles["bowls"]}>
          {ARCHETYPES.map((a) => (
            <li key={a.slug} className="frame-slot">
              <Link
                to={`/bowls/${a.slug}`}
                className={`${styles["bowl"]} frame-card`}
                data-testid={`landing-bowl-${a.slug}`}
              >
                <BowlPicture archetype={a} small />
                <span>{a.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <footer className={styles["footer"]}>
        <Link to={ROUTES.about} className={styles["about"]} data-testid="landing-about">
          About
        </Link>
      </footer>
    </section>
  );
}
