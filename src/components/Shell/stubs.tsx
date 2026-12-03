// Stand-ins for the C9 pages until each page task adds `src/pages/<Module>.tsx` (the router picks
// the real module up on its own). The Build stub composes BuilderLayout with plain zone content so
// the zones, tabs and history rules can be checked before T22 to T30 land.
import type { ComponentType } from "react";
import { CATEGORY_GRAMS, ROUTES } from "../../contracts/constants.ts";
import type { BuilderStep, Step } from "../../contracts/domain.ts";
import { INGREDIENTS, PRESETS } from "../../data/index.ts";
import { Link, type PageId } from "../../router.ts";
import { useFilters } from "../../state/filters.ts";
import { canNext, canReveal } from "../../state/selectors.ts";
import { useBowl } from "../../state/store.tsx";
import { useOverlay } from "../../state/ui.ts";
import { STEP_LABEL, STEPS } from "../StepTabs/index.ts";
import { BuilderLayout } from "./BuilderLayout.tsx";
import { PagePlaceholder } from "./Shell.tsx";
import styles from "./stubs.module.css";

function Placeholder(p: { id: string; title: string; body: string; build?: boolean }) {
  return (
    <PagePlaceholder testId={`page-${p.id}`} title={p.title}>
      <p>{p.body}</p>
      {p.build && <Link to={ROUTES.build}>Build a bowl</Link>}
    </PagePlaceholder>
  );
}

function BowlArt() {
  const { state } = useBowl();
  const n = state.bowl.base.length + state.bowl.protein.length + state.bowl.veg.length;
  return (
    <svg viewBox="0 0 100 100" className={styles["bowlArt"]} role="img" aria-label="Bowl">
      <circle cx="50" cy="50" r="46" className={styles["rim"]} />
      <circle cx="50" cy="50" r="38" className={n ? styles["filled"] : styles["empty"]} />
    </svg>
  );
}

function Meter() {
  const { live } = useBowl();
  const m = live.macros;
  return (
    <div className={styles["meter"]}>
      <span>
        <strong>{Math.round(m.protein)} g</strong> protein
      </span>
      <span>{Math.round(m.kcal)} kcal</span>
    </div>
  );
}

function Cards({ step }: { step: Step }) {
  const { state, dispatch } = useBowl();
  return INGREDIENTS.filter((i) => i.step === step && !i.retired).map((i) => (
    <button
      key={i.id}
      type="button"
      className={styles["card"]}
      aria-pressed={state.bowl[step].some((p) => p.id === i.id)}
      data-testid={`card-${i.id}`}
      onClick={() => {
        dispatch({ type: "toggle", step, id: i.id });
      }}
    >
      <span className={styles["cardName"]}>{i.name}</span>
      <span className={styles["cardMeta"]}>{CATEGORY_GRAMS[step]} g</span>
    </button>
  ));
}

function Sauces() {
  const { dispatch } = useBowl();
  return PRESETS.map((p) => (
    <button
      key={p.id}
      type="button"
      className={styles["card"]}
      onClick={() => {
        dispatch({ type: "sauceAdd", presetId: p.id });
      }}
    >
      <span className={styles["cardName"]}>{p.name}</span>
    </button>
  ));
}

function ActionBar() {
  const { state, dispatch } = useBowl();
  const at = STEPS.indexOf(state.step);
  const next: BuilderStep | undefined = STEPS[at + 1];
  const ready = canReveal(state);
  return (
    <>
      <span className={styles["counter"]}>
        Step {at + 1} of {STEPS.length}
      </span>
      <span className={styles["actions"]}>
        {ready && next && (
          <button
            type="button"
            className={styles["text"]}
            onClick={() => {
              dispatch({ type: "reveal" });
            }}
          >
            Reveal
          </button>
        )}
        <button
          type="button"
          className={styles["next"]}
          data-testid="actionbar-next"
          disabled={next ? !canNext(state) : !ready}
          onClick={() => {
            dispatch(next ? { type: "step", step: next } : { type: "reveal" });
          }}
        >
          {next ? `Next: ${STEP_LABEL[next]}` : "Reveal my bowl"}
        </button>
      </span>
    </>
  );
}

function Build() {
  const { state, dispatch } = useBowl();
  const [filters] = useFilters();
  const [, setOverlay] = useOverlay();
  const active = (filters.diet === "all" ? 0 : 1) + filters.freeOf.length;
  return (
    <BuilderLayout
      bowl={<BowlArt />}
      meter={<Meter />}
      stepTools={
        <button
          type="button"
          className={styles["pill"]}
          aria-label={`Filters, ${active} on`}
          onClick={() => {
            setOverlay("filters");
          }}
        >
          <span className={styles["pillWord"]}>Filters · </span>
          {active}
        </button>
      }
      actionBar={<ActionBar />}
    >
      {state.revealed ? (
        <div className={styles["reveal"]} data-testid="page-build-reveal">
          <p>Your bowl is ready.</p>
          <button
            type="button"
            className={styles["pill"]}
            onClick={() => {
              dispatch({ type: "edit" });
            }}
          >
            Edit bowl
          </button>
        </div>
      ) : state.step === "sauce" ? (
        <Sauces />
      ) : (
        <Cards step={state.step} />
      )}
    </BuilderLayout>
  );
}

function BuildPage() {
  return (
    <div className={styles["build"]} data-testid="page-build">
      <Build />
    </div>
  );
}

export const PAGE_STUBS: Record<PageId, ComponentType> = {
  landing: () => (
    <Placeholder
      id="landing"
      title="Slop bowls, built your way"
      body="Pick a base, a protein, veggies and a sauce, and watch it land."
      build
    />
  ),
  build: BuildPage,
  archetype: () => (
    <Placeholder id="archetype" title="A house bowl" body="This bowl's recipe lands here soon." />
  ),
  about: () => (
    <Placeholder id="about" title="About" body="Where the numbers and photos come from." />
  ),
  my: () => <Placeholder id="my" title="My bowls" body="Bowls you save show up here." build />,
  feed: () => <Placeholder id="feed" title="The Slop Feed" body="Coming later." />,
  published: () => <Placeholder id="published" title="A published bowl" body="Coming later." />,
};
