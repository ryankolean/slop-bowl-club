// Turnstile siteverify rules (spec, Security and abuse; D7). fetch is always mocked here.
import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from "../../worker/turnstile.ts";
import { testEnv } from "./helpers.ts";
import { mockSiteverify } from "./img-fixtures.ts";

const REAL = "0x4AAAAAAAnotATestSecretAtAll000000";
const prod = testEnv({
  ENVIRONMENT: "production",
  TURNSTILE_SECRET: REAL,
  TURNSTILE_HOSTS: "a.example, b.example",
});
const good = { success: true, hostname: "b.example", action: "img", cdata: "CODE" };

afterEach(() => {
  vi.restoreAllMocks();
});

describe("verifyTurnstile in production", () => {
  it("passes a fresh token for this host, action and cdata, sending the real secret", async () => {
    const { calls } = mockSiteverify(good);
    expect(await verifyTurnstile(prod, "tok", "img", "CODE", "203.0.113.1")).toBe(true);
    expect(calls[0]?.form.get("secret")).toBe(REAL);
    expect(calls[0]?.form.get("response")).toBe("tok");
    expect(calls[0]?.form.get("remoteip")).toBe("203.0.113.1");
  });

  for (const [why, patch] of [
    ["success is false", { success: false }],
    ["the hostname is not listed", { hostname: "evil.example" }],
    ["the action differs", { action: "rate" }],
    ["the cdata differs", { cdata: "OTHER" }],
  ] as const) {
    it(`fails when ${why}`, async () => {
      mockSiteverify({ ...good, ...patch });
      expect(await verifyTurnstile(prod, "tok", "img", "CODE")).toBe(false);
    });
  }

  it("fails closed when the secret is unset", async () => {
    const { spy } = mockSiteverify(good);
    expect(
      await verifyTurnstile(testEnv({ ...prod, TURNSTILE_SECRET: "" }), "t", "img", "CODE"),
    ).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it("fails closed on a network error, a non-200 or a body that is not JSON", async () => {
    for (const reply of [
      () => Promise.reject(new Error("offline")),
      () => Promise.resolve(new Response("nope", { status: 500 })),
      () => Promise.resolve(new Response("not json")),
    ]) {
      vi.restoreAllMocks();
      mockSiteverify(reply);
      expect(await verifyTurnstile(prod, "tok", "img", "CODE")).toBe(false);
    }
  });

  it("refuses empty and oversize tokens without calling siteverify", async () => {
    const { spy } = mockSiteverify(good);
    expect(await verifyTurnstile(prod, "", "img", "CODE")).toBe(false);
    expect(await verifyTurnstile(prod, "x".repeat(2049), "img", "CODE")).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("verifyTurnstile outside production (D7)", () => {
  it("verifies against the always-pass test secret, whatever secret is configured", async () => {
    const { calls } = mockSiteverify({ success: true, hostname: "example.com", action: "test" });
    const env = testEnv({ ENVIRONMENT: "preview", TURNSTILE_SECRET: REAL });
    expect(await verifyTurnstile(env, "tok", "img", "CODE")).toBe(true);
    expect(calls[0]?.form.get("secret")).toBe("1x0000000000000000000000000000000AA");
  });

  it("still needs success from siteverify", async () => {
    mockSiteverify({ success: false });
    expect(await verifyTurnstile(testEnv(), "tok", "img", "CODE")).toBe(false);
  });
});
