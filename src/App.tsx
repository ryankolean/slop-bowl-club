import type { AppProps } from "./contracts/ui.ts";
import { BowlProvider } from "./state/store.tsx";

// Placeholder until T21 builds the app shell. It takes the C9 `AppProps` so fixtures and tests can
// mount it in a given state already; T21 wires the rest of the props.
export function App({ initialState }: AppProps) {
  return (
    <BowlProvider {...(initialState ? { initial: initialState } : {})}>
      <main data-testid="app-shell">
        <h1>Slop Bowl Club</h1>
      </main>
    </BowlProvider>
  );
}
