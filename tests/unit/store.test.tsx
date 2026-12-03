// The store mirrors the in-progress bowl to sessionStorage (sbc:v1:draft), so a reload mid-build
// restores it and a new tab starts fresh (spec, Goals 9a; C5).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { STORAGE_KEYS } from "../../src/contracts/constants.ts";
import { initialState } from "../../src/state/reducer.ts";
import { BowlProvider, useBowl } from "../../src/state/store.tsx";

const DRAFT = STORAGE_KEYS.session.draft;

const SEEDED: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-breast", portion: "extra" }],
  veg: [{ id: "broccoli", portion: "light" }],
  sauces: [],
};

type Probe = ReturnType<typeof useBowl>;

let root: Root | undefined;
let latest: Probe | undefined;

function Capture(p: { onRender: (b: Probe) => void }) {
  p.onRender(useBowl());
  return null;
}

function mount(props: { initial?: typeof initialState } = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const r = createRoot(host);
  root = r;
  act(() => {
    r.render(
      <BowlProvider {...props}>
        <Capture
          onRender={(b) => {
            latest = b;
          }}
        />
      </BowlProvider>,
    );
  });
}

beforeEach(() => {
  sessionStorage.clear();
  latest = undefined;
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
});

describe("bowl store session mirror", () => {
  it("restores the bowl seeded in sbc:v1:draft", () => {
    sessionStorage.setItem(DRAFT, JSON.stringify(SEEDED));
    mount();
    expect(latest?.state.bowl).toEqual(SEEDED);
    expect(latest?.state.step).toBe("base");
    expect(latest?.state.source).toBe("new");
  });

  it("starts empty when nothing is stored", () => {
    mount();
    expect(latest?.state).toEqual(initialState);
  });

  it("starts empty when the stored draft is not a bowl", () => {
    sessionStorage.setItem(DRAFT, '{"base":"rice"}');
    mount();
    expect(latest?.state.bowl).toEqual(initialState.bowl);
  });

  it("drops ids the catalog no longer knows and keeps the rest", () => {
    sessionStorage.setItem(
      DRAFT,
      JSON.stringify({
        ...SEEDED,
        veg: [
          { id: "broccoli", portion: "light" },
          { id: "gone-veg", portion: "regular" },
        ],
        sauces: [["s-kewpie", "s-nope"]],
      }),
    );
    mount();
    expect(latest?.state.bowl.veg).toEqual(SEEDED.veg);
    expect(latest?.state.bowl.sauces).toEqual([["s-kewpie"]]);
  });

  it("prefers an explicit initial state over the stored draft", () => {
    sessionStorage.setItem(DRAFT, JSON.stringify(SEEDED));
    mount({ initial: { ...initialState, step: "veg" } });
    expect(latest?.state.bowl).toEqual(initialState.bowl);
    expect(latest?.state.step).toBe("veg");
  });

  it("mirrors every bowl change back to sbc:v1:draft", () => {
    mount();
    act(() => latest?.dispatch({ type: "toggle", step: "base", id: "quinoa" }));
    expect(JSON.parse(sessionStorage.getItem(DRAFT) ?? "null")).toEqual({
      ...initialState.bowl,
      base: [{ id: "quinoa", portion: "regular" }],
    });
    act(() => latest?.dispatch({ type: "startOver" }));
    expect(sessionStorage.getItem(DRAFT)).toBeNull();
  });

  it("derives only a valid bowl and always has a live view", () => {
    mount();
    expect(latest?.derived).toBeNull();
    expect(latest?.live.macros).toBeDefined();
    act(() => {
      latest?.dispatch({ type: "toggle", step: "base", id: "quinoa" });
      latest?.dispatch({ type: "toggle", step: "protein", id: "tofu" });
      latest?.dispatch({ type: "sauceAdd", presetId: "spicy-mayo" });
    });
    expect(latest?.derived).not.toBeNull();
  });
});
