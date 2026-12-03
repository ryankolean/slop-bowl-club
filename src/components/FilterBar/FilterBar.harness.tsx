// Gallery entry (dev only): the filter bar on the shared, persisted filters (useFilters), so a chip
// toggled here survives a reload, plus the empty-step state. The phone button is in the FiltersSheet demo.
import { useFilters } from "../../state/filters.ts";
import { NO_FILTERS } from "./counts.ts";
import { EmptyStep } from "./EmptyStep.tsx";
import { FilterBar } from "./FilterBar.tsx";

export default function FilterBarDemo() {
  const [filters, setFilters] = useFilters();
  return (
    <div style={{ display: "grid", gap: "var(--s-4)" }}>
      <FilterBar filters={filters} layout="chips" onFilters={setFilters} onOpen={() => undefined} />
      <EmptyStep
        onClear={() => {
          setFilters(NO_FILTERS);
        }}
      />
    </div>
  );
}
