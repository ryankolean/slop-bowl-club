// Gallery entry (dev only): the bowl wired like the page will wire it, on the real store. On the
// w18 paths it starts in that fixture's state (w18 opens the chicken thigh popover); on f04 it shows
// the same bowl at Light, Regular and Extra side by side. The plain gallery shows a sample bowl. On
// other fixtures it renders nothing, so it never moves their layout (sorted first, a bowl here would
// push their anchors and popovers down the page).
import { useState } from "react";
import type { Bowl as BowlData, Filters, Portion } from "../../contracts/domain.ts";
import type { Fixture } from "../../contracts/ui.ts";
import f04 from "../../dev/fixtures/f04.ts";
import w18Filtered from "../../dev/fixtures/w18-filtered.ts";
import w18 from "../../dev/fixtures/w18.ts";
import { DEV_FIXTURE_PREFIX } from "../../dev/routes.ts";
import { filterConflicts } from "../../lib/filters.ts";
import { liveBowl } from "../../lib/live.ts";
import { BowlProvider, useBowl } from "../../state/store.tsx";
import type { BowlState } from "../../state/types.ts";
import { PORTION_NAME, PORTIONS } from "../PortionControl/index.ts";
import { Bowl } from "./Bowl.tsx";
import styles from "./Bowl.harness.module.css";

const BY_PATH = new Map<string, Fixture>(
  [w18, w18Filtered, f04].map((f) => [`${DEV_FIXTURE_PREFIX}${f.id}`, f]),
);

const SAMPLE: BowlData = {
  base: [{ id: "quinoa", portion: "regular" }],
  protein: [{ id: "tofu", portion: "regular" }],
  veg: [
    { id: "avocado", portion: "regular" },
    { id: "carrot", portion: "regular" },
  ],
  sauces: [["s-tahini", "s-lemon", "s-garlic"]],
};

const NONE: Filters = { diet: "all", freeOf: [] };

function StoreBowl({ filters, initial }: { filters: Filters; initial: string | null }) {
  const { state, live } = useBowl();
  const [key, setKey] = useState<string | null>(initial);
  return (
    <div className={styles["zone"]}>
      <Bowl
        bowl={state.bowl}
        live={live}
        zone="picked"
        rejection={state.rejection}
        highlight={null}
        filteredIds={filterConflicts(state.bowl, filters).map((c) => c.id)}
        onWedge={() => undefined}
        selection={{ key, set: setKey }}
      />
    </div>
  );
}

function Portions({ state }: { state: BowlState }) {
  const at = (portion: Portion): BowlData => ({
    ...state.bowl,
    protein: state.bowl.protein.map((p) => ({ ...p, portion })),
  });
  return (
    <div className={styles["row"]} data-testid="bowl-portions">
      {PORTIONS.map((portion) => {
        const bowl = at(portion);
        return (
          <figure key={portion} className={styles["cell"]} data-testid={`bowl-portion-${portion}`}>
            <div className={styles["zone"]}>
              <Bowl
                bowl={bowl}
                live={liveBowl(bowl)}
                zone="picked"
                rejection={null}
                highlight={null}
                filteredIds={[]}
                onWedge={() => undefined}
              />
            </div>
            <figcaption className={styles["caption"]}>{PORTION_NAME[portion]}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}

const GALLERY = `${DEV_FIXTURE_PREFIX}primitives`;

export default function BowlHarness() {
  const fixture = BY_PATH.get(location.pathname);
  if (!fixture && location.pathname !== GALLERY) return null;
  if (fixture?.id === "f04") return <Portions state={fixture.state} />;
  const state = fixture?.state ?? { ...w18.state, bowl: SAMPLE };
  return (
    <BowlProvider initial={state}>
      <StoreBowl
        filters={fixture?.filters ?? NONE}
        initial={fixture?.id === "w18" ? "protein:chicken-thigh" : null}
      />
    </BowlProvider>
  );
}
