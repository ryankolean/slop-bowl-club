// Gallery entry (dev only): the bowl wired like the page will wire it, on the real store. On the
// w18-filtered path it starts in that fixture's state; on f04 it shows the same bowl at Light,
// Regular and Extra side by side, and on b01 one bowl per topping count. The plain gallery shows a
// sample bowl. On other fixtures it renders nothing, so it never moves their layout (sorted first, a bowl here would push their anchors and
// popovers down the page). w18 itself renders through the app (T30e).
import { useState } from "react";
import type { Bowl as BowlData, Filters, Portion } from "../../contracts/domain.ts";
import type { Fixture } from "../../contracts/ui.ts";
import b01 from "../../dev/fixtures/b01.ts";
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
  [w18Filtered, f04, b01].map((f) => [`${DEV_FIXTURE_PREFIX}${f.id}`, f]),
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

function StoreBowl({ filters }: { filters: Filters }) {
  const { state, live } = useBowl();
  const [key, setKey] = useState<string | null>(null);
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

/** 1 to 6 toppings: odd counts over one base, even over two; the sauces change with the count. */
function Counts({ state }: { state: BowlState }) {
  const { base, protein, veg, sauces } = state.bowl;
  const [drizzle, dollop] = sauces;
  const poured = [[], [dollop], [drizzle], [], [dollop], [drizzle, dollop]];
  return (
    <div className={styles["row"]} data-testid="bowl-counts">
      {poured.map((list, i) => {
        const n = i + 1;
        const bowl: BowlData = {
          base: base.slice(0, n % 2 ? 1 : 2),
          protein: protein.slice(0, n),
          veg: veg.slice(0, Math.max(0, n - protein.length)),
          sauces: list.filter((s) => s !== undefined),
        };
        return (
          <figure key={n} className={styles["cell"]} data-testid={`bowl-count-${String(n)}`}>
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
  if (fixture?.id === "b01") return <Counts state={fixture.state} />;
  if (fixture?.id === "f04") return <Portions state={fixture.state} />;
  const state = fixture?.state ?? { ...w18.state, bowl: SAMPLE };
  return (
    <BowlProvider initial={state}>
      <StoreBowl filters={fixture?.filters ?? NONE} />
    </BowlProvider>
  );
}
