// `/dev/fixture/:id` (contract C9): the real app in a fixture's state, with motion finished, reduced
// motion forced and fonts awaited. Dev and `--mode fixtures` builds only; see src/dev/routes.ts.
// `data-fixture-ready` turns true once the page is safe to measure or screenshot.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { App } from "../App.tsx";
import { setArtMode } from "../art/placement.ts";
import type { AppProps, Fixture } from "../contracts/ui.ts";
import { finishAll } from "../motion/registry.ts";
import { matchRoute } from "../router.ts";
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

// Every routed page is a lazy chunk (C9 routes) whose root keeps `data-testid="page-<id>"`
// (Ownership rule 7), so that root being in the DOM means the page has resolved and committed.
function pageRoot(f: Fixture): string {
  return `[data-testid="page-${matchRoute(f.route).page}"]`;
}

// After the commit that mounts the page, React runs its passive effects in a later task, and those
// may start motion. A message posted from here lands after that task (a MessageChannel, not a
// timer, so a spec's fake clock cannot hold it back).
function afterPassiveEffects(then: () => void): () => void {
  const channel = new MessageChannel();
  channel.port1.onmessage = then;
  channel.port2.postMessage(null);
  return () => {
    channel.port1.close();
  };
}

// Calls `then` once `selector` is in `host` and the page's effects have run; returns a stop
// function for unmount.
function onPageMounted(host: HTMLElement, selector: string, then: () => void): () => void {
  let stopNext = () => {};
  const observer = new MutationObserver(() => {
    if (!host.querySelector(selector)) return;
    observer.disconnect();
    stopNext = afterPassiveEffects(then);
  });
  if (host.querySelector(selector)) stopNext = afterPassiveEffects(then);
  else observer.observe(host, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    stopNext();
  };
}

export function FixtureRoute({ id }: { id: string }) {
  const fixture = FIXTURES.get(id);
  const [ready, setReady] = useState(false);
  // A new id without a reload drops the flag during render, so no commit shows the old id's
  // settle, and an id switched away from and back has to settle again.
  const [shownId, setShownId] = useState(id);
  if (shownId !== id) {
    setShownId(id);
    setReady(false);
  }
  const host = useRef<HTMLDivElement>(null);
  const page = fixture && fixture.harness !== "primitives" ? pageRoot(fixture) : null;

  // C9 `flags.art`: set during render, so the app below already reads this fixture's art on its
  // first render. Baselines force "placeholder", so it is also the default; a kit fixture opts in.
  const artMode = fixture?.flags?.art ?? "placeholder";
  setArtMode(artMode);
  // Leaving the route restores kits, so the rest of the app draws what production does. The reset
  // waits a microtask and skips if the route is mounted again by then: a StrictMode remount runs
  // this cleanup and then the children's layout effects before ours, and those must still read the
  // fixture's art.
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    setArtMode(artMode);
    return () => {
      mounted.current = false;
      queueMicrotask(() => {
        if (!mounted.current) setArtMode("kits");
      });
    };
  }, [artMode]);

  // Before paint, so no frame renders with motion on.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset["reducedMotion"] = "true";
    return () => {
      delete root.dataset["reducedMotion"];
    };
  }, []);

  // An app fixture's page mounts after this effect, so the flag waits for it; motion that page
  // starts on mount is finished before the flag flips, in a later commit.
  useEffect(() => {
    let live = true;
    const settle = () => {
      finishAll();
      void fontsReady().then(() => {
        if (live) setReady(true);
      });
    };
    const el = host.current;
    let stop = () => {};
    if (page && el) stop = onPageMounted(el, page, settle);
    else settle();
    return () => {
      live = false;
      stop();
    };
  }, [id, page]);

  if (!fixture) {
    return (
      <main className={styles["missing"]}>
        <p data-testid="fixture-missing">No fixture named {id}.</p>
      </main>
    );
  }

  return (
    <div
      ref={host}
      data-testid="fixture-root"
      data-fixture={fixture.id}
      data-fixture-ready={String(ready)}
    >
      {/* Keyed by the fixture and the art mode: a new id mounts a fresh store with its own state,
          and memoized art from the other mode never survives a switch. */}
      {fixture.harness === "primitives" ? (
        <PrimitivesHarness />
      ) : (
        <App key={`${fixture.id}:${artMode}`} {...appProps(fixture)} />
      )}
    </div>
  );
}
