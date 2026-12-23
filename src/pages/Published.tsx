// `/b/:id` (C9, T51; spec Community (M2); W16): a published bowl. The Reveal's layout for someone
// else's bowl plus rating: the bowl, its name, macros, diet and allergen tags, the average, the
// spoons, Build this bowl (the builder with the replay) and the share actions, then the recipe,
// macros and grocery list. The stats come from the API; the bowl itself is decoded from its code.
import { useEffect, useRef, useState } from "react";
import { AllergenTags } from "../components/AllergenTags/index.ts";
import { GroceryList } from "../components/GroceryList/index.ts";
import { Legend, LegendButton, useLegendLayout } from "../components/Legend/index.ts";
import { MacroPanel } from "../components/MacroPanel/index.ts";
import { BowlThumb } from "../components/MyBowls/BowlThumb.tsx";
import { ServingsStepper } from "../components/ServingsStepper/index.ts";
import { ShareSheet } from "../components/ShareSheet/index.ts";
import {
  Spoons,
  cachedBowl,
  getBowl,
  rateBowl,
  type BowlRes,
  type Stars,
} from "../components/Spoons/index.ts";
import { ToastHost, toast } from "../components/Toast/index.ts";
import { useFlags } from "../components/Shell/index.ts";
import { CATEGORY_GRAMS, ROUTES } from "../contracts/constants.ts";
import type { Bowl, DerivedBowl, Diet, Step } from "../contracts/domain.ts";
import { ingredientById } from "../data/index.ts";
import { decode } from "../lib/codec.ts";
import { deriveBowl } from "../lib/derive.ts";
import { sauceRecipe } from "../lib/fractions.ts";
import { roundMacros } from "../lib/macros.ts";
import { getPlatform } from "../platform/index.ts";
import { Link, useNavigate, useRoute } from "../router.ts";
import { COPY, runShareAction } from "../share/actions.ts";
import { siteOrigin } from "../share/links.ts";
import { useBowl } from "../state/store.tsx";
import { useOverlay } from "../state/ui.ts";
import { markRebuild } from "./build/rebuildReplay.ts";
import styles from "./Published.module.css";

const DIET_LABEL: Record<Diet, string> = { vegan: "Vegan", vegetarian: "Vegetarian", omni: "Omni" };
const STEPS: readonly Step[] = ["base", "protein", "veg"];
const APP_TITLE = "Slop Bowl Club";

type Loaded = { kind: "loaded"; stats: BowlRes; bowl: Bowl; derived: DerivedBowl };
type View = { kind: "loading" } | { kind: "missing" } | { kind: "failed" } | Loaded;

function toView(stats: BowlRes): View {
  const r = decode(stats.code);
  // A code that no longer decodes (an item retired since) has nothing to show or rebuild.
  if (!r.ok) return { kind: "missing" };
  return { kind: "loaded", stats, bowl: r.bowl, derived: deriveBowl(r.bowl) };
}

function average(avg: number, count: number): string {
  if (count === 0) return "No ratings yet. Be the first.";
  return `${avg.toFixed(1)} average · ${String(count)} ${count === 1 ? "rating" : "ratings"}`;
}

export function publishedUrl(id: string): string {
  return `${siteOrigin()}${ROUTES.published.replace(":id", id)}`;
}

function Message(p: { title: string; body: string; retry?: () => void }) {
  return (
    <section className={styles["page"]} data-testid="page-published">
      <div className={styles["message"]} data-testid="published-missing">
        <h2 className={styles["name"]}>{p.title}</h2>
        <p className={styles["meta"]}>{p.body}</p>
        {p.retry ? (
          <button
            type="button"
            className={`${styles["primary"]} frame-pill`}
            data-testid="published-retry"
            onClick={p.retry}
          >
            Try again
          </button>
        ) : (
          <Link
            to={ROUTES.build}
            className={`${styles["primary"]} frame-pill`}
            data-testid="published-build-own"
          >
            Build your own
          </Link>
        )}
      </div>
    </section>
  );
}

function Skeleton() {
  return (
    <section className={styles["page"]} data-testid="page-published" aria-busy="true">
      <div className={styles["art"]}>
        <BowlThumb bowl={null} sauces={[]} />
      </div>
      <p className={styles["sr"]} role="status">
        Fetching the bowl
      </p>
    </section>
  );
}

function PublishedBowl({ view, onRated }: { view: Loaded; onRated: (s: BowlRes) => void }) {
  const { stats, bowl, derived } = view;
  const { dispatch } = useBowl();
  const navigate = useNavigate();
  const flags = useFlags();
  const [overlay, setOverlay] = useOverlay();
  const legendLayout = useLegendLayout();
  const legendAnchor = useRef<HTMLElement | null>(null);
  const shareAnchor = useRef<HTMLElement | null>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const [servings, setServings] = useState(1);
  const m = roundMacros(derived.macros);

  // Focus the name, as the Reveal does (spec, Focus management), without scrolling to it.
  useEffect(() => {
    nameRef.current?.focus({ preventScroll: true });
  }, [stats.id]);

  useEffect(() => {
    document.title = `${derived.name} | ${APP_TITLE}`;
    return () => {
      document.title = APP_TITLE;
    };
  }, [derived.name]);

  const openLegend = () => {
    legendAnchor.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOverlay("legend");
  };
  const openSheet = () => {
    const el = document.activeElement;
    shareAnchor.current = el instanceof HTMLButtonElement ? el : null;
    setOverlay("share");
  };
  const closeOverlay = () => {
    setOverlay(null);
  };

  const build = () => {
    // Someone else's bowl, opened in the builder with the same replay a shared link gets.
    markRebuild(bowl);
    dispatch({ type: "load", bowl, source: "shared", reveal: true });
    navigate(ROUTES.build);
  };

  const shareImage = () => {
    void runShareAction("image", {
      code: stats.code,
      bowl,
      derived,
      noWebShare: flags.noWebShare === true,
      openSheet,
    });
  };

  const shareLink = () => {
    const { share, analytics } = getPlatform();
    void share.shareLink({ title: derived.name, url: publishedUrl(stats.id) }).then((r) => {
      if (r === "shared" || r === "copied") analytics.track("share_link");
      if (r === "copied") toast({ text: COPY.linkCopied });
      if (r === "failed") toast({ text: COPY.copyFailed, hold: "long" });
    });
  };

  const rate = async (stars: Stars): Promise<boolean> => {
    const out = await rateBowl(stats.id, stars);
    if (!out) return false;
    onRated({ ...stats, avg: out.avg, count: out.count, score: out.score, mine: out.mine });
    return true;
  };

  return (
    <article className={styles["page"]} data-testid="page-published" data-id={stats.id}>
      <div className={styles["art"]} data-testid="published-bowl">
        <BowlThumb bowl={bowl} sauces={derived.sauces} />
      </div>

      <header className={styles["intro"]}>
        <h2 className={styles["name"]} tabIndex={-1} ref={nameRef} data-testid="published-name">
          {derived.name}
        </h2>
        <p className={styles["meta"]} data-testid="published-macros">
          {m.kcal} kcal · P {m.protein} g · C {m.carbs} g · F {m.fat} g
        </p>
        <div className={styles["tags"]}>
          <span
            className={`${styles["diet"]} frame-pill`}
            data-diet={derived.diet}
            data-testid="published-diet"
          >
            {DIET_LABEL[derived.diet]}
          </span>
          <AllergenTags allergens={derived.allergens} onOpenLegend={openLegend} />
          <LegendButton onOpen={openLegend} />
        </div>
        <p className={styles["meta"]} data-testid="published-average">
          {average(stats.avg, stats.count)}
        </p>
      </header>

      <div className={styles["rate"]}>
        <Spoons key={stats.id} mine={stats.mine} onRate={rate} />
      </div>

      <div className={styles["actions"]}>
        <button
          type="button"
          className={`${styles["primary"]} frame-pill`}
          data-testid="published-build"
          onClick={build}
        >
          Build this bowl
        </button>
        <div className={styles["pair"]} role="group" aria-label="Share">
          <button
            type="button"
            className={`${styles["secondary"]} frame-pill`}
            data-testid="published-share-image"
            onClick={shareImage}
          >
            Share image
          </button>
          <button
            type="button"
            className={`${styles["secondary"]} frame-pill`}
            data-testid="published-share-link"
            onClick={shareLink}
          >
            Share link
          </button>
        </div>
        <p className={styles["more"]} aria-hidden="true">
          Recipe and macros below
        </p>
      </div>

      <section className={styles["recipe"]} aria-labelledby="published-recipe-title">
        <div className={styles["recipeHead"]}>
          <h3 id="published-recipe-title" className={styles["heading"]}>
            Recipe
          </h3>
          <ServingsStepper value={servings} onChange={setServings} />
        </div>
        <ul
          className={`${styles["lines"]} ${styles["list"]} frame-card`}
          data-testid="published-ingredients"
        >
          {STEPS.flatMap((step) =>
            bowl[step].map((pick, i) => (
              <li key={`${step}-${pick.id}`} className={styles["line"]}>
                <span>{ingredientById(pick.id)?.name ?? pick.id}</span>
                <span className={styles["qty"]}>{(derived.grams[step][i] ?? 0) * servings} g</span>
              </li>
            )),
          )}
        </ul>
        {bowl.sauces.map((sauce, si) => (
          <div
            key={si}
            className={`${styles["sauce"]} ${styles["list"]} frame-card`}
            data-testid={`published-sauce-${String(si)}`}
          >
            <p className={styles["sauceName"]}>
              {derived.sauces[si]?.name}{" "}
              <span className={styles["qty"]}>({CATEGORY_GRAMS.sauce * servings} g)</span>
            </p>
            <ul className={styles["lines"]}>
              {sauceRecipe(sauce, servings).map((line) => (
                <li key={line.id} className={styles["line"]}>
                  <span>{line.name}</span>
                  <span className={styles["qty"]}>{line.display}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <MacroPanel macros={derived.macros} servings={servings} />
        <GroceryList bowl={bowl} derived={derived} servings={servings} />
      </section>

      <Legend
        open={overlay === "legend"}
        layout={legendLayout}
        anchor={legendAnchor}
        onClose={closeOverlay}
      />
      <ShareSheet
        open={overlay === "share"}
        code={stats.code}
        bowl={bowl}
        derived={derived}
        anchor={shareAnchor}
        onClose={closeOverlay}
      />
    </article>
  );
}

function PublishedRoute({ id }: { id: string }) {
  // A bowl read earlier in this page (Back to it, or the primed w16 fixture) paints at once.
  const [view, setView] = useState<View>(() => {
    const held = cachedBowl(id);
    return held ? toView(held) : { kind: "loading" };
  });
  const [attempt, setAttempt] = useState(0);
  const needsFetch = view.kind === "loading";

  useEffect(() => {
    if (!needsFetch) return;
    let live = true;
    void getBowl(id).then((r) => {
      if (!live) return;
      if (r.ok) setView(toView(r.bowl));
      else setView({ kind: r.reason === "not_found" ? "missing" : "failed" });
    });
    return () => {
      live = false;
    };
  }, [id, needsFetch, attempt]);

  if (view.kind === "loading") return <Skeleton />;
  if (view.kind === "missing") {
    return (
      <Message
        title="This bowl wandered off"
        body="It may have been taken down. Build one of your own instead."
      />
    );
  }
  if (view.kind === "failed") {
    return (
      <Message
        title="Couldn't fetch this bowl"
        body="Check your connection and try again."
        retry={() => {
          setView({ kind: "loading" });
          setAttempt((a) => a + 1);
        }}
      />
    );
  }
  return (
    <PublishedBowl
      view={view}
      onRated={(stats) => {
        setView(toView(stats));
      }}
    />
  );
}

export default function PublishedPage() {
  const id = useRoute().params["id"] ?? "";
  return (
    <>
      {/* Keyed by id: another published bowl starts fresh. */}
      <PublishedRoute key={id} id={id} />
      <ToastHost />
    </>
  );
}
