// `/bowls/:slug` (C9, T41; spec Goals 18, W13): one of the 12 house bowls as a recipe page. The
// build prerenders the same facts as static HTML for search (scripts/postbuild.d/10-prerender.mjs);
// this page takes over once the app loads. Build this bowl loads the bowl and lands on its Reveal
// after the replay, the same path a shared link takes.
import { useEffect, useMemo, useRef } from "react";
import { AllergenTags } from "../components/AllergenTags/index.ts";
import { BowlThumb } from "../components/MyBowls/BowlThumb.tsx";
import { ROUTES } from "../contracts/constants.ts";
import type { Archetype, Diet, Step } from "../contracts/domain.ts";
import { ARCHETYPES, ingredientById } from "../data/index.ts";
import { deriveBowl } from "../lib/derive.ts";
import { sauceRecipe } from "../lib/fractions.ts";
import { roundMacros } from "../lib/macros.ts";
import { Link, useNavigate, useRoute } from "../router.ts";
import { useBowl } from "../state/store.tsx";
import styles from "./Archetype.module.css";

const DIET_LABEL: Record<Diet, string> = { vegan: "Vegan", vegetarian: "Vegetarian", omni: "Omni" };
const STEPS: readonly Step[] = ["base", "protein", "veg"];
/** index.html's title. */
const APP_TITLE = "Slop Bowl Club";
/** How many other house bowls the page links to (W13 item 3). */
const MORE = 3;

/** The next few house bowls in catalog order, wrapping, so every page links on to different ones. */
function moreBowls(slug: string): Archetype[] {
  const at = ARCHETYPES.findIndex((a) => a.slug === slug);
  return Array.from(
    { length: MORE },
    (_, i) => ARCHETYPES[(at + 1 + i) % ARCHETYPES.length],
  ).filter((a): a is Archetype => a !== undefined);
}

function NotFound() {
  // An unknown slug is served index.html by the SPA fallback, which says `index`; this keeps a
  // mistyped or retired link out of search results.
  useEffect(() => {
    const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robots) return;
    const before = robots.content;
    robots.content = "noindex";
    return () => {
      robots.content = before;
    };
  }, []);

  return (
    <section className={styles["page"]} data-testid="page-archetype">
      <div className={styles["intro"]} data-testid="archetype-not-found">
        <h2 className={styles["title"]}>That bowl is not on the menu</h2>
        <p className={styles["blurb"]}>Pick one of the house bowls, or build your own.</p>
      </div>
      <Link
        to={ROUTES.home}
        className={`${styles["build"]} frame-pill`}
        data-testid="archetype-home"
      >
        See the house bowls
      </Link>
    </section>
  );
}

function Recipe({ archetype }: { archetype: Archetype }) {
  const { dispatch } = useBowl();
  const navigate = useNavigate();
  const derived = useMemo(() => deriveBowl(archetype.bowl), [archetype]);
  const m = roundMacros(derived.macros);
  const { bowl } = archetype;
  const page = useRef<HTMLElement>(null);

  // The shell's main element scrolls, not the window: a More bowls link opens the next recipe at
  // its top.
  useEffect(() => {
    const scroller = page.current?.closest("main");
    if (scroller) scroller.scrollTop = 0;
  }, []);

  // The prerendered page already carries this title, so leaving restores the app's own title, not
  // whatever the tab showed on arrival.
  useEffect(() => {
    document.title = `${archetype.name} slop bowl recipe | ${APP_TITLE}`;
    return () => {
      document.title = APP_TITLE;
    };
  }, [archetype]);

  const build = () => {
    dispatch({ type: "load", bowl, source: "archetype", reveal: true });
    navigate(ROUTES.build);
  };

  return (
    <article
      ref={page}
      className={styles["page"]}
      data-testid="page-archetype"
      data-slug={archetype.slug}
    >
      <header className={styles["intro"]}>
        <p className={styles["kicker"]}>Slop bowl recipe</p>
        <h2 className={styles["title"]} data-testid="archetype-title">
          {archetype.name}
        </h2>
        <p className={styles["blurb"]} data-testid="archetype-blurb">
          {archetype.blurb}
        </p>
      </header>

      <div className={styles["art"]} data-testid="archetype-bowl">
        <BowlThumb bowl={bowl} sauces={derived.sauces} />
      </div>

      <button
        type="button"
        className={`${styles["build"]} frame-pill`}
        data-testid="archetype-build"
        onClick={build}
      >
        Build this bowl
      </button>

      <p className={styles["macros"]} data-testid="archetype-macros">
        <b>{m.kcal}</b> kcal · <b>{m.protein} g</b> protein · <b>{m.carbs} g</b> carbs ·{" "}
        <b>{m.fat} g</b> fat <span className={styles["note"]}>(1 bowl, approximate)</span>
      </p>

      <div className={styles["tags"]}>
        <span
          className={`${styles["diet"]} frame-pill`}
          data-diet={derived.diet}
          data-testid="archetype-diet"
        >
          {DIET_LABEL[derived.diet]}
        </span>
        <AllergenTags allergens={derived.allergens} />
        <Link
          to={ROUTES.about}
          className={styles["legend"]}
          aria-label="What do these tags mean?"
          data-testid="archetype-legend"
        >
          <span className="frame-circle">?</span>
        </Link>
      </div>

      <div className={styles["details"]}>
        <section className={styles["section"]} aria-labelledby="archetype-ingredients-heading">
          <h3 className={styles["heading"]} id="archetype-ingredients-heading">
            Ingredients
          </h3>
          <ul
            className={`${styles["lines"]} ${styles["list"]} frame-card`}
            data-testid="archetype-ingredients"
          >
            {STEPS.flatMap((step) =>
              bowl[step].map((pick, i) => (
                <li key={`${step}-${pick.id}`} className={styles["line"]}>
                  <span>{ingredientById(pick.id)?.name ?? pick.id}</span>
                  <span className={styles["qty"]}>{derived.grams[step][i] ?? 0} g</span>
                </li>
              )),
            )}
          </ul>
        </section>

        <section className={styles["section"]} aria-labelledby="archetype-sauce-heading">
          <h3 className={styles["heading"]} id="archetype-sauce-heading">
            Sauce
          </h3>
          {bowl.sauces.map((sauce, i) => (
            <div
              key={i}
              className={`${styles["sauce"]} ${styles["list"]} frame-card`}
              data-testid={`archetype-sauce-${String(i)}`}
            >
              <p className={styles["sauceName"]}>{derived.sauces[i]?.name}</p>
              <ul className={styles["lines"]}>
                {sauceRecipe(sauce).map((line) => (
                  <li key={line.id} className={styles["line"]}>
                    <span>{line.name}</span>
                    <span className={styles["qty"]}>{line.display}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className={styles["section"]} aria-labelledby="archetype-how-heading">
          <h3 className={styles["heading"]} id="archetype-how-heading">
            How the slop bowl works
          </h3>
          <p className={styles["body"]} data-testid="archetype-explainer">
            A slop bowl is everything good in one bowl: a base, a protein, a few veggies and a sauce
            you mix yourself. The grams are for one regular bowl. Tap Build this bowl to watch it
            land, then swap anything you like.
          </p>
        </section>

        <nav className={styles["section"]} aria-labelledby="archetype-more-heading">
          <h3 className={styles["heading"]} id="archetype-more-heading">
            More bowls
          </h3>
          <ul className={styles["more"]} data-testid="archetype-more">
            {moreBowls(archetype.slug).map((a) => (
              <li key={a.slug} className="frame-slot">
                <Link
                  to={`/bowls/${a.slug}`}
                  className={`${styles["pill"]} frame-pill`}
                  data-testid={`archetype-more-${a.slug}`}
                >
                  {a.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </article>
  );
}

export default function ArchetypePage() {
  const slug = useRoute().params["slug"] ?? "";
  const archetype = ARCHETYPES.find((a) => a.slug === slug);
  // Keyed by slug, so a More bowls link starts the next recipe fresh.
  return archetype ? <Recipe key={archetype.slug} archetype={archetype} /> : <NotFound />;
}
