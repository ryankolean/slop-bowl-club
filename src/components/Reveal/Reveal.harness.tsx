// Gallery entry for the primitives harness (dev only). On its own fixture paths (w07, w07-shared,
// w08, d02) it covers the gallery with a full-screen Reveal in that fixture's state, since the
// shell mounts the Reveal only from T30. Elsewhere it offers a boxed demo behind a button.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Fixture } from "../../contracts/ui.ts";
import { matchDevRoute } from "../../dev/routes.ts";
import { encode } from "../../lib/codec.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { validateBowl } from "../../lib/rules.ts";
import { initialState } from "../../state/reducer.ts";
import type { BowlState } from "../../state/types.ts";
import { Reveal } from "./Reveal.tsx";

const modules = import.meta.glob<{ default: Fixture }>("../../dev/fixtures/{w07,w08,d02}*.ts", {
  eager: true,
});
const FIXTURES = new Map(Object.values(modules).map((m) => [m.default.id, m.default]));

const DEMO: BowlState = (FIXTURES.get("w07")?.state ?? initialState) satisfies BowlState;

function DemoReveal({ start, scroll }: { start: BowlState; scroll?: number }) {
  const [s, setS] = useState(start);
  const host = useRef<HTMLDivElement>(null);
  const valid = validateBowl(s.bowl).length === 0;
  const derived = useMemo(() => (valid ? deriveBowl(s.bowl) : null), [s.bowl, valid]);

  useLayoutEffect(() => {
    const el = host.current?.querySelector<HTMLElement>('[data-testid="reveal"]');
    if (el && scroll) el.scrollTop = scroll;
  }, [scroll]);

  if (!derived) return <p>This fixture's bowl is not valid.</p>;
  const noop = () => undefined;
  return (
    <div ref={host} style={{ height: "100%" }}>
      <Reveal
        bowl={s.bowl}
        derived={derived}
        code={encode(s.bowl)}
        servings={s.servings}
        source={s.source}
        edited={s.edited}
        saved={s.saved}
        onServings={(n) => {
          setS((x) => ({ ...x, servings: n }));
        }}
        onShare={noop}
        onSave={() => {
          setS((x) => ({ ...x, saved: true }));
        }}
        onEdit={() => {
          setS((x) => ({ ...x, edited: true }));
        }}
        onSurprise={noop}
        onStartOver={noop}
        onRemix={() => {
          setS((x) => ({ ...x, edited: true }));
        }}
        onOpenLegend={noop}
      />
    </div>
  );
}

export default function RevealHarness() {
  const route = matchDevRoute(location.pathname);
  const fixture = route ? FIXTURES.get(route.id) : undefined;

  useEffect(() => {
    if (!fixture) return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, [fixture]);

  if (fixture) {
    return (
      <div
        style={{ position: "fixed", inset: 0, zIndex: "var(--zi-sheet)" }}
        data-testid="reveal-fixture"
      >
        <DemoReveal start={fixture.state} {...(fixture.scroll ? { scroll: fixture.scroll } : {})} />
      </div>
    );
  }
  return <BoxedDemo />;
}

// The Reveal focuses its name on mount, which scrolls the page to it. The gallery renders every
// entry at once, so mounting it on load would drag the page away from whichever fixture is under
// test (the w12-desktop legend popover ended up off screen). It mounts on request instead.
function BoxedDemo() {
  const [shown, setShown] = useState(false);
  if (!shown) {
    return (
      <button
        type="button"
        data-testid="reveal-demo-open"
        onClick={() => {
          setShown(true);
        }}
      >
        Show the reveal
      </button>
    );
  }
  return (
    <div style={{ height: "calc(var(--s-6) * 20)", overflow: "hidden" }}>
      <DemoReveal start={DEMO} />
    </div>
  );
}
