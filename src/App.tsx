// The App entry (C9). Fixtures and tests mount the real app through it in a given state; with no
// props it follows the address bar.
import { Suspense, useLayoutEffect } from "react";
import type { AppProps, FixtureFlags } from "./contracts/ui.ts";
import { FlagsContext, Shell } from "./components/Shell/index.ts";
import { PageBoundary } from "./components/SystemStates/index.ts";
import { PAGES, RouterProvider, useRoute } from "./router.ts";
import { useFilters } from "./state/filters.ts";
import { BowlProvider } from "./state/store.tsx";
import { useOverlay } from "./state/ui.ts";

const NO_FLAGS: FixtureFlags = {};

function Page() {
  const { page, path } = useRoute();
  const Current = PAGES[page];
  return (
    <PageBoundary path={path}>
      <Suspense fallback={null}>
        <Current />
      </Suspense>
    </PageBoundary>
  );
}

// Filters and the open overlay are shared module stores, so a fixture seeds them once, before paint.
function Seed({ filters, overlay }: { filters: AppProps["filters"]; overlay: AppProps["overlay"] }) {
  const [, setFilters] = useFilters();
  const [, setOverlay] = useOverlay();
  useLayoutEffect(() => {
    if (filters) setFilters(filters);
    if (overlay) setOverlay(overlay);
    // Seeding is a mount-time step only; later prop changes are not fixture states.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export function App({ initialPath, initialState, filters, overlay, flags }: AppProps) {
  return (
    <FlagsContext value={flags ?? NO_FLAGS}>
      <RouterProvider {...(initialPath !== undefined ? { initialPath } : {})}>
        <BowlProvider {...(initialState ? { initial: initialState } : {})}>
          <Seed filters={filters} overlay={overlay} />
          <Shell>
            <Page />
          </Shell>
        </BowlProvider>
      </RouterProvider>
    </FlagsContext>
  );
}
