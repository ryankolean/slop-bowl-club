// Gallery entry for the primitives harness (dev only). On `/dev/fixture/w02-cards` and `w03` it
// renders that fixture's step as a live card grid on the real reducer; everywhere else it shows
// the W19 card states side by side.
import { useReducer, useState } from "react";
import type { Step } from "../../contracts/domain.ts";
import type { Fixture } from "../../contracts/ui.ts";
import { INGREDIENTS, ingredientById } from "../../data/index.ts";
import w02Cards from "../../dev/fixtures/w02-cards.ts";
import w03 from "../../dev/fixtures/w03.ts";
import { DEV_FIXTURE_PREFIX } from "../../dev/routes.ts";
import { initialState, reducer } from "../../state/reducer.ts";
import type { Rejection } from "../../state/types.ts";
import { IngredientCard } from "./IngredientCard.tsx";
import { cardGrams } from "./grams.ts";
import styles from "./IngredientCard.harness.module.css";

const GRIDS: Record<string, Fixture> = {
  [`${DEV_FIXTURE_PREFIX}${w02Cards.id}`]: w02Cards,
  [`${DEV_FIXTURE_PREFIX}${w03.id}`]: w03,
};

const noop = (): void => undefined;

function Grid({ fixture }: { fixture: Fixture }) {
  const [s, dispatch] = useReducer(reducer, fixture.state);
  const step: Step = s.step === "sauce" ? "base" : s.step;
  const rejection =
    s.rejection?.target.kind === "step" && s.rejection.target.step === step ? s.rejection : null;
  return (
    <div className={styles["grid"]} data-testid="cards-demo">
      {INGREDIENTS.filter((i) => i.step === step && !i.retired).map((i) => (
        <IngredientCard
          key={i.id}
          ingredient={i}
          pick={s.bowl[step].find((p) => p.id === i.id) ?? null}
          grams={cardGrams(s.bowl, step, i.id)}
          filtered={false}
          rejection={rejection}
          onToggle={(id) => {
            dispatch({ type: "toggle", step, id });
          }}
          onPortion={(id, portion) => {
            dispatch({ type: "portion", step, id, portion });
          }}
        />
      ))}
    </div>
  );
}

function item(id: string) {
  const i = ingredientById(id);
  if (!i) throw new Error(`unknown ingredient ${id}`);
  return i;
}

const limit = (at: number): Rejection => ({
  target: { kind: "step", step: "veg" },
  reason: "full",
  at,
});

function States() {
  // Each tap on the at-limit card is a new rejection, so it shakes every time.
  const [limitAt, setLimitAt] = useState(0);
  const tofu = item("tofu");
  const edamame = item("edamame");
  const corn = item("corn");
  const states = [
    { key: "default", label: "Default", ingredient: tofu, pick: null, filtered: false },
    {
      key: "selected",
      label: "Selected + portion",
      ingredient: tofu,
      pick: { id: "tofu", portion: "regular" as const },
      filtered: false,
    },
    {
      key: "filtered",
      label: "In bowl, filtered out",
      ingredient: edamame,
      pick: { id: "edamame", portion: "regular" as const },
      filtered: true,
    },
    {
      key: "limit",
      label: "At limit (tap to shake)",
      ingredient: corn,
      pick: null,
      filtered: false,
    },
    {
      key: "failed",
      label: "Art failed: name stays",
      ingredient: { ...tofu, id: "tofu-no-art" },
      pick: null,
      filtered: false,
    },
  ];
  return (
    <div className={styles["grid"]} data-testid="card-states">
      {states.map((st) => (
        <figure key={st.key} className={styles["state"]} data-testid={`card-state-${st.key}`}>
          <IngredientCard
            ingredient={st.ingredient}
            pick={st.pick}
            grams={cardGrams(initialState.bowl, st.ingredient.step, st.ingredient.id)}
            filtered={st.filtered}
            rejection={st.key === "limit" && limitAt > 0 ? limit(limitAt) : null}
            onToggle={
              st.key === "limit"
                ? () => {
                    setLimitAt((n) => n + 1);
                  }
                : noop
            }
            onPortion={noop}
          />
          <figcaption className={styles["caption"]}>{st.label}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export default function IngredientCardDemo() {
  const fixture = GRIDS[location.pathname.replace(/\/$/, "")];
  return fixture ? <Grid fixture={fixture} /> : <States />;
}
