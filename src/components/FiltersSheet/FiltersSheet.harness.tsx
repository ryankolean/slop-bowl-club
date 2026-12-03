// Gallery entry (dev only): a builder step row wired the way T30 will wire it. The phone Filters
// button opens the sheet, and the allergen row warns about filtered items with a one-tap remove.
// FixtureRoute passes no state or filters to the gallery, so this demo takes them from the w04 or
// w05-filtered fixture, and opens the sheet itself on /dev/fixture/w04. It keeps its own open state
// rather than useOverlay: the T21a Sheet demo opens on any "filters" overlay, so two sheets would
// stack.
import { useState } from "react";
import type { Filters } from "../../contracts/domain.ts";
import type { Fixture } from "../../contracts/ui.ts";
import { DEV_FIXTURE_PREFIX } from "../../dev/routes.ts";
import w04 from "../../dev/fixtures/w04.ts";
import w05 from "../../dev/fixtures/w05-filtered.ts";
import { useBowl, BowlProvider } from "../../state/store.tsx";
import { FilterBar } from "../FilterBar/index.ts";
import { FilterConflicts } from "./FilterConflicts.tsx";
import { FiltersSheet } from "./FiltersSheet.tsx";
import { useRemoveFiltered } from "./useRemoveFiltered.ts";

const STEP_TITLE = {
  base: "Pick a base",
  protein: "Up to 2 proteins",
  veg: "Up to 4 veggies",
  sauce: "Sauce",
};

function StepRow({ fixture }: { fixture: Fixture }) {
  const { state } = useBowl();
  const [filters, setFilters] = useState<Filters>(fixture.filters ?? { diet: "all", freeOf: [] });
  const [open, setOpen] = useState(fixture === w04);
  const remove = useRemoveFiltered();

  return (
    <div style={{ display: "grid", gap: "var(--s-3)" }} data-testid="filters-demo">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--s-3)",
        }}
      >
        <h3 style={{ margin: 0 }}>{STEP_TITLE[state.step]}</h3>
        <FilterBar
          filters={filters}
          layout="button"
          onFilters={setFilters}
          onOpen={() => {
            setOpen(true);
          }}
        />
      </div>
      <FilterConflicts bowl={state.bowl} filters={filters} onRemove={remove} />
      <FiltersSheet
        open={open}
        bowl={state.bowl}
        step={state.step}
        filters={filters}
        onFilters={setFilters}
        onRemove={remove}
        onLegend={() => undefined}
        onClose={() => {
          setOpen(false);
        }}
      />
    </div>
  );
}

export default function FiltersSheetDemo() {
  const fixture = location.pathname === `${DEV_FIXTURE_PREFIX}w04` ? w04 : w05;
  return (
    <BowlProvider initial={fixture.state}>
      <StepRow fixture={fixture} />
    </BowlProvider>
  );
}
