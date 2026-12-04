// T36: the invisible Turnstile widget (spec: Unique-bowl image cache; Security and abuse). A fake
// `turnstile` global stands in for Cloudflare's script, so each answer (token, error, timeout,
// blocked script) is pinned; every failure is null, never a throw.
import { afterEach, describe, expect, it, vi } from "vitest";
import { TURNSTILE_SCRIPT, createTurnstile, type TurnstileApi } from "../../src/share/turnstile.ts";

type Opts = Parameters<TurnstileApi["render"]>[1];

function fakeApi(answer: (o: Opts) => void) {
  const seen: Opts[] = [];
  const api: TurnstileApi = {
    render: vi.fn((_el: HTMLElement, o: Opts) => {
      seen.push(o);
      return `w${String(seen.length)}`;
    }),
    execute: vi.fn(() => {
      const o = seen.at(-1);
      if (o) answer(o);
    }),
    remove: vi.fn(),
  };
  return { api, seen };
}

afterEach(() => {
  document.head.replaceChildren();
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe("turnstile client", () => {
  it("renders an invisible widget for the action and cdata and returns its token", async () => {
    const { api, seen } = fakeApi((o) => {
      o.callback("tok-1");
    });
    const t = createTurnstile({ document, win: { turnstile: api }, siteKey: "key" });
    expect(await t.token("img", "CODE")).toBe("tok-1");
    expect(seen[0]).toMatchObject({
      sitekey: "key",
      action: "img",
      cData: "CODE",
      execution: "execute",
    });
    expect(api.remove).toHaveBeenCalledWith("w1");
    expect(document.querySelector("[data-turnstile]")).toBeNull();
  });

  it("answers null without a site key, on a challenge error and on expiry", async () => {
    const ok = fakeApi((o) => {
      o.callback("x");
    });
    expect(
      await createTurnstile({ document, win: { turnstile: ok.api }, siteKey: undefined }).token(
        "img",
        "c",
      ),
    ).toBe(null);
    expect(ok.api.render).not.toHaveBeenCalled();
    for (const cb of ["error-callback", "expired-callback", "timeout-callback"] as const) {
      const { api } = fakeApi((o) => {
        o[cb]();
      });
      expect(
        await createTurnstile({ document, win: { turnstile: api }, siteKey: "k" }).token(
          "img",
          "c",
        ),
      ).toBe(null);
    }
  });

  it("gives up after its timeout when the widget never answers", async () => {
    vi.useFakeTimers();
    const { api } = fakeApi(() => undefined);
    const p = createTurnstile({
      document,
      win: { turnstile: api },
      siteKey: "k",
      timeoutMs: 50,
    }).token("img", "c");
    await vi.advanceTimersByTimeAsync(60);
    expect(await p).toBe(null);
    expect(api.remove).toHaveBeenCalled();
  });

  it("gives up on a script that never loads, and tries a fresh one next time", async () => {
    vi.useFakeTimers();
    const win: { turnstile?: TurnstileApi } = {};
    const t = createTurnstile({ document, win, siteKey: "k", timeoutMs: 50 });
    const first = t.token("img", "c");
    await vi.advanceTimersByTimeAsync(60);
    expect(await first).toBe(null);
    expect(document.head.querySelector("script")).toBeNull();
    const second = t.token("img", "c");
    await vi.advanceTimersByTimeAsync(0);
    expect(document.head.querySelectorAll("script")).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(60);
    expect(await second).toBe(null);
    vi.useRealTimers();
  });

  it("loads the script on first use and answers null when it is blocked, then tries again", async () => {
    const win: { turnstile?: TurnstileApi } = {};
    const t = createTurnstile({ document, win, siteKey: "k" });
    const first = t.token("img", "c");
    await Promise.resolve();
    const script = document.head.querySelector("script");
    expect(script?.src).toBe(TURNSTILE_SCRIPT);
    script?.dispatchEvent(new Event("error"));
    expect(await first).toBe(null);
    expect(document.head.querySelector("script")).toBeNull();

    const second = t.token("img", "c");
    await Promise.resolve();
    const again = document.head.querySelector("script");
    expect(again).not.toBeNull();
    win.turnstile = fakeApi((o) => {
      o.callback("late");
    }).api;
    again?.dispatchEvent(new Event("load"));
    expect(await second).toBe("late");
  });

  it("answers null when render throws", async () => {
    const api: TurnstileApi = {
      render: () => {
        throw new Error("bad key");
      },
      execute: vi.fn(),
      remove: vi.fn(),
    };
    expect(
      await createTurnstile({ document, win: { turnstile: api }, siteKey: "k" }).token("img", "c"),
    ).toBe(null);
  });
});
