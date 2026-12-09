// T39: /my lists saved bowls (W11), survives corrupt storage (Review Focus 2) and offers the install
// card after the second saved bowl (N01 A).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.tsx";
import { ROUTES, STORAGE_KEYS } from "../../src/contracts/constants.ts";
import type { SavedBowl } from "../../src/contracts/domain.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { clearToast } from "../../src/components/Toast/index.ts";

const KEY = STORAGE_KEYS.local.myBowls;
const [A, B] = ARCHETYPES.map((a) => ({ code: encode(a.bowl), name: deriveBowl(a.bowl).name }));
if (!A || !B) throw new Error("need two archetypes");

const saved = (list: unknown) => {
  localStorage.setItem(KEY, JSON.stringify(list));
};
const entry = (b: { code: string; name: string }, savedAt: number): SavedBowl => ({
  ...b,
  savedAt,
});

function mount() {
  return render(<App initialPath={ROUTES.myBowls} flags={{ standalone: false }} />);
}

function firePrompt() {
  const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  };
  e.prompt = vi.fn(() => Promise.resolve());
  e.userChoice = Promise.resolve({ outcome: "accepted" });
  window.dispatchEvent(e);
  return e;
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  clearToast();
  window.dispatchEvent(new Event("appinstalled"));
});

describe("My bowls page", () => {
  it("keeps its page id and links to About at the bottom", async () => {
    mount();
    const page = await screen.findByTestId("page-my");
    const about = within(page).getByTestId("my-about");
    expect(about.getAttribute("href")).toBe(ROUTES.about);
    const all = page.querySelectorAll("a, button");
    expect(all[all.length - 1]).toBe(about);
  });

  it("shows the empty state with a way to build", async () => {
    mount();
    expect(await screen.findByTestId("my-bowls-empty")).toBeTruthy();
    expect(screen.getByText("Nothing yet")).toBeTruthy();
    expect(screen.getByTestId("my-bowls-build").textContent).toBe("Build your bowl");
  });

  it("lists saved bowls newest first with name, kcal and protein", async () => {
    saved([entry(A, Date.UTC(2026, 10, 30, 12)), entry(B, Date.UTC(2026, 10, 28, 12))]);
    mount();
    const rows = await screen.findAllByTestId(/^my-bowls-row-/);
    expect(rows.map((r) => r.dataset["code"])).toEqual([A.code, B.code]);
    expect(within(rows[0] as HTMLElement).getByText(A.name)).toBeTruthy();
    expect(rows[0]?.textContent).toMatch(/\d+ kcal · \d+ g P/);
  });

  it.each([
    ["invalid JSON", "{not json"],
    ["an old shape", JSON.stringify({ bowls: ["abc"] })],
    ["entries of the wrong shape", JSON.stringify(["abc", { code: 1, name: "x" }, null])],
  ])("does not crash on %s", async (_, raw) => {
    localStorage.setItem(KEY, raw);
    mount();
    expect(await screen.findByTestId("my-bowls-empty")).toBeTruthy();
  });

  it("greys a bowl whose code no longer decodes, with Remove and no Rebuild", async () => {
    saved([entry(A, 2), { code: "zzzz", name: "Tahini Situation", savedAt: 1 }]);
    mount();
    const broken = await screen.findByTestId("my-bowls-row-zzzz");
    expect(broken.dataset["broken"]).toBe("true");
    expect(within(broken).getByText("Can't rebuild this one")).toBeTruthy();
    expect(within(broken).queryByTestId("my-bowls-rebuild-zzzz")).toBeNull();
    fireEvent.click(within(broken).getByTestId("my-bowls-remove-zzzz"));
    expect(screen.queryByTestId("my-bowls-row-zzzz")).toBeNull();
    expect(JSON.parse(localStorage.getItem(KEY) ?? "[]")).toHaveLength(1);
  });

  it("rebuilds a saved bowl onto the Reveal in the builder", async () => {
    saved([entry(A, 1)]);
    mount();
    fireEvent.click(await screen.findByTestId(`my-bowls-rebuild-${A.code}`));
    expect(await screen.findByTestId("page-build")).toBeTruthy();
    expect(await screen.findByTestId("reveal")).toBeTruthy();
  });

  it("removes from the menu with an Undo toast that puts it back in place", async () => {
    saved([entry(A, 2), entry(B, 1)]);
    mount();
    fireEvent.click(await screen.findByTestId(`my-bowls-menu-${A.code}`));
    fireEvent.click(await screen.findByTestId(`my-bowls-menu-remove-${A.code}`));
    expect(screen.queryByTestId(`my-bowls-row-${A.code}`)).toBeNull();
    const toast = await screen.findByTestId("toast");
    fireEvent.click(within(toast).getByRole("button", { name: /undo/i }));
    const rows = await screen.findAllByTestId(/^my-bowls-row-/);
    expect(rows.map((r) => r.dataset["code"])).toEqual([A.code, B.code]);
    expect(JSON.parse(localStorage.getItem(KEY) ?? "[]")).toEqual([entry(A, 2), entry(B, 1)]);
  });
});

describe("My bowls undo", () => {
  it("keeps a bowl saved while the Undo toast was up", async () => {
    saved([entry(A, 2), entry(B, 1)]);
    mount();
    fireEvent.click(await screen.findByTestId(`my-bowls-menu-${A.code}`));
    fireEvent.click(await screen.findByTestId(`my-bowls-menu-remove-${A.code}`));
    const C = { code: "fresh", name: "Fresh", savedAt: 3 };
    saved([C, entry(B, 1)]);
    fireEvent.click(within(await screen.findByTestId("toast")).getByTestId("toast-undo"));
    expect(JSON.parse(localStorage.getItem(KEY) ?? "[]")).toEqual([entry(A, 2), C, entry(B, 1)]);
  });
});

describe("install card on My bowls", () => {
  it("does not count bowls that can't be rebuilt", async () => {
    firePrompt();
    saved([entry(A, 2), { code: "zzzz", name: "Gone", savedAt: 1 }]);
    mount();
    await screen.findByTestId("my-bowls-row-zzzz");
    expect(screen.queryByTestId("install-card")).toBeNull();
  });

  it("does not show with one saved bowl", async () => {
    firePrompt();
    saved([entry(A, 1)]);
    mount();
    await screen.findByTestId("page-my");
    expect(screen.queryByTestId("install-card")).toBeNull();
  });

  it("shows after the second saved bowl and installs through the saved prompt", async () => {
    const e = firePrompt();
    saved([entry(A, 2), entry(B, 1)]);
    mount();
    const card = await screen.findByTestId("install-card");
    await act(async () => {
      fireEvent.click(within(card).getByTestId("install-card-add"));
      await Promise.resolve();
    });
    expect(e.prompt).toHaveBeenCalledTimes(1);
  });

  it("hides for 30 days after Not now", async () => {
    firePrompt();
    saved([entry(A, 2), entry(B, 1)]);
    mount();
    fireEvent.click(await screen.findByTestId("install-card-not-now"));
    expect(screen.queryByTestId("install-card")).toBeNull();
    const until = Number(localStorage.getItem(STORAGE_KEYS.local.installSnoozeUntil));
    expect(until - Date.now()).toBeGreaterThan(29 * 24 * 3600 * 1000);
    cleanup();
    mount();
    await screen.findByTestId("page-my");
    expect(screen.queryByTestId("install-card")).toBeNull();
  });

  it("does not show inside the installed app", async () => {
    firePrompt();
    saved([entry(A, 2), entry(B, 1)]);
    render(<App initialPath={ROUTES.myBowls} flags={{ standalone: true }} />);
    await screen.findByTestId("page-my");
    expect(screen.queryByTestId("install-card")).toBeNull();
  });
});
