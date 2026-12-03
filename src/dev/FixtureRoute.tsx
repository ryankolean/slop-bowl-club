// `/dev/fixture/:id` (contract C9): the real app in a fixture's state, with motion finished, reduced
// motion forced and fonts awaited. Dev and `--mode fixtures` builds only; see src/dev/routes.ts.
// `data-fixture-ready` turns true once the page is safe to measure or screenshot.
import { useEffect, useLayoutEffect, useState } from "react";
import { App } from "../App.tsx";
import type { AppProps, Fixture } from "../contracts/ui.ts";
import { finishAll } from "../motion/registry.ts";
import { PrimitivesHarness } from "./PrimitivesHarness.tsx";
import styles from "./FixtureRoute.module.css";

const modules = import.meta.glob<{ default: Fixture }>("./fixtures/*.ts", { eager: true });
const FIXTURES = new Map(Object.values(modules).map((m) => [m.default.id, m.default]));

function appProps(f: Fixture): AppProps {
  const props: AppProps = { initialPath: f.route, initialState: f.state };
  if (f.filters) props.filters = f.filters;
  if (f.overlay) props.overlay = f.overlay;
  if (f.flags) props.flags = f.flags;
  return props;
}

function fontsReady(): Promise<unknown> {
  return "fonts" in document ? document.fonts.ready : Promise.resolve();
}

export function FixtureRoute({ id }: { id: string }) {
  const fixture = FIXTURES.get(id);
  const [ready, setReady] = useState(false);

  // Before paint, so no frame renders with motion on.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset["reducedMotion"] = "true";
    return () => {
      delete root.dataset["reducedMotion"];
    };
  }, []);

  useEffect(() => {
    let live = true;
    finishAll();
    void fontsReady().then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, [id]);

  if (!fixture) {
    return (
      <main className={styles["missing"]}>
        <p data-testid="fixture-missing">No fixture named {id}.</p>
      </main>
    );
  }

  return (
    <div data-testid="fixture-root" data-fixture={fixture.id} data-fixture-ready={String(ready)}>
      {fixture.harness === "primitives" ? <PrimitivesHarness /> : <App {...appProps(fixture)} />}
    </div>
  );
}
