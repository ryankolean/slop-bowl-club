// T25b: a new pick waits up to 300 ms for its art to decode before its C7 entrance starts (spec,
// Ingredient art). Until then it must not paint at its end state, or it pops in, vanishes and then
// animates. Here image decoding never resolves and the clock is fake, so only the 300 ms cap ends
// the wait. GSAP keeps its own clock: its ticker reads the real Date.now and, unless faked, steps on
// real animation frames, so a frame landing mid-test (likely on a loaded CI runner) moved the entrance
// past its start state. Its frames are faked too, so motion only advances when the test says so.
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";

type BowlMod = typeof import("../../src/components/Bowl/index.ts");
type StoreMod = typeof import("../../src/state/store.tsx");
type RegistryMod = typeof import("../../src/motion/registry.ts");
type Gsap = (typeof import("../../src/motion/gsap.ts"))["gsap"];

let root: Root | null = null;
let B: BowlMod;
let store: StoreMod;
let registry: RegistryMod;
let gsap: Gsap;
let dispatch: ReturnType<StoreMod["useBowl"]>["dispatch"] | null = null;
let decodes = 0;

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

class NeverDecodes {
  src = "";
  decode(): Promise<void> {
    decodes++;
    return new Promise(() => undefined);
  }
}

const START: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "tofu", portion: "regular" }],
  veg: [{ id: "corn", portion: "regular" }],
  sauces: [],
};

function Inner() {
  const { state, live, dispatch: d } = store.useBowl();
  useEffect(() => {
    dispatch = d;
  });
  return (
    <B.Bowl
      bowl={state.bowl}
      live={live}
      zone="picked"
      rejection={null}
      highlight={null}
      filteredIds={[]}
      onWedge={() => undefined}
    />
  );
}

async function mount(bowl: Bowl = START) {
  B = await import("../../src/components/Bowl/index.ts");
  store = await import("../../src/state/store.tsx");
  registry = await import("../../src/motion/registry.ts");
  const { initialState } = await import("../../src/state/reducer.ts");
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root?.render(
      <store.BowlProvider initial={{ ...initialState, bowl }}>
        <Inner />
      </store.BowlProvider>,
    );
  });
}

function toggleKimchi() {
  act(() => {
    dispatch?.({ type: "toggle", step: "veg", id: "kimchi" });
  });
}

function live(id: string): SVGGElement[] {
  return [
    ...document.querySelectorAll<SVGGElement>(`[data-item="${id}"]:not([data-leaving="true"])`),
  ];
}

function only(id: string): SVGGElement {
  const [g, ...rest] = live(id);
  if (!g || rest.length) throw new Error(`expected one live ${id} layer`);
  return g;
}

/** Whether the layer shows anything: the layer and its portion (the entrance target) are above 0. */
function painted(g: SVGGElement): boolean {
  if (g.style.opacity === "0") return false;
  const drawn = [...g.querySelectorAll<SVGElement>('[data-part="lift"], [data-part="portion"]')];
  return drawn.length > 0 && drawn.every((p) => p.style.opacity !== "0");
}

async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function settle() {
  await act(async () => {
    registry.finishAll();
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
}

beforeEach(async () => {
  vi.resetModules();
  decodes = 0;
  vi.stubGlobal("Image", NeverDecodes);
  ({ gsap } = await import("../../src/motion/gsap.ts"));
  // The ticker picks up requestAnimationFrame when it wakes, so it sleeps across the swap.
  gsap.ticker.sleep();
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"],
  });
  gsap.ticker.wake();
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  dispatch = null;
  document.body.innerHTML = "";
  sessionStorage.clear();
  gsap.ticker.sleep();
  vi.useRealTimers();
  gsap.ticker.wake();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset["reducedMotion"];
});

describe("a new pick under full motion", () => {
  it("stays hidden for the whole decode wait, then hands over to its entrance", async () => {
    await mount();
    toggleKimchi();
    const g = only("kimchi");
    expect(decodes).toBeGreaterThan(0);
    expect(g.style.opacity).toBe("0");

    await wait(299);
    expect(g.style.opacity).toBe("0");

    await wait(1);
    // The entrance owns it now: the layer is open, its parts sit at the entrance's start state.
    expect(g.style.opacity).toBe("1");
    expect(painted(g)).toBe(false);

    await settle();
    expect(painted(g)).toBe(true);
  });

  it("finishAll during the wait shows it whole, and no entrance replays it later", async () => {
    await mount();
    toggleKimchi();
    const g = only("kimchi");
    await settle();
    expect(painted(g)).toBe(true);
    await wait(300);
    expect(painted(g)).toBe(true);
  });

  it("never hides a layer that was there on the first render", async () => {
    await mount({ ...START, veg: [...START.veg, { id: "kimchi", portion: "regular" }] });
    expect(painted(only("kimchi"))).toBe(true);
    expect(painted(only("corn"))).toBe(true);
  });
});

describe("a new pick under reduced motion", () => {
  beforeEach(() => {
    document.documentElement.dataset["reducedMotion"] = "true";
  });

  it("is not held for the decode: its fade starts on its first frame", async () => {
    await mount();
    toggleKimchi();
    const g = only("kimchi");
    expect(decodes).toBe(0);
    // The 150 ms fade is already running, from opacity 0.
    expect(Number(g.style.opacity)).toBeLessThan(1);
    await settle();
    expect(g.style.opacity).toBe("1");
    expect(painted(g)).toBe(true);
  });
});

describe.each([
  ["full motion", false],
  ["reduced motion", true],
])("pick, unpick and repick during the wait, under %s", (_name, reduced) => {
  beforeEach(() => {
    if (reduced) document.documentElement.dataset["reducedMotion"] = "true";
  });

  it("ends in one visible layer with no leftovers", async () => {
    await mount();
    toggleKimchi();
    toggleKimchi();
    // A pick that never entered leaves without ever showing its end state.
    const out = document.querySelector<SVGGElement>('[data-item="kimchi"][data-leaving="true"]');
    if (out && !reduced) expect(painted(out)).toBe(false);
    toggleKimchi();
    if (!reduced) expect(painted(only("kimchi"))).toBe(false);

    await wait(300);
    await settle();
    await settle();

    const g = only("kimchi");
    expect(document.querySelector('[data-leaving="true"]')).toBeNull();
    expect(g.style.opacity).toBe("1");
    expect(painted(g)).toBe(true);
  });
});
