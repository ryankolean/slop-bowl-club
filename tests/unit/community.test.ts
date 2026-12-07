// T51: the M2 client calls (spec, Community (M2); Identity and abuse; C11). Publish and rate send a
// Turnstile token bound to the right action and cdata, the anonymous id rides only in X-Anon-Id,
// and every response is checked before the page uses it.
import { describe, expect, it, vi } from "vitest";
import { HEADERS, STORAGE_KEYS } from "../../src/contracts/constants.ts";
import {
  anonId,
  getBowl,
  parseBowl,
  publishBowl,
  rateBowl,
  type BowlRes,
  type CommunityDeps,
} from "../../src/components/Spoons/community.ts";
import { createStorage } from "../../src/platform/storage.ts";

const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const ID = "abcDEF123_-";

const BOWL: BowlRes = {
  id: ID,
  code: "ARBkRFMeR1GUWLDE4PUJDA",
  name: "Tofu Remix",
  family: "soy-seitan",
  diet: "vegetarian",
  allergens: ["peanut", "soy"],
  macros: { kcal: 534, protein: 35, carbs: 59, fat: 21 },
  avg: 4.4,
  count: 38,
  score: 4.29,
  mine: 4,
};

type Call = { url: string; init: RequestInit | undefined };

function deps(
  answer: Response | (() => Promise<Response>),
  token: string | null = "tok",
): { d: CommunityDeps; calls: Call[]; tokens: string[][] } {
  localStorage.clear();
  const calls: Call[] = [];
  const tokens: string[][] = [];
  const d: CommunityDeps = {
    fetch: (input, init) => {
      calls.push({ url: input as string, init });
      return typeof answer === "function" ? answer() : Promise.resolve(answer.clone());
    },
    storage: createStorage(),
    token: (action, cdata) => {
      tokens.push([action, cdata]);
      return Promise.resolve(token);
    },
    uuid: () => UUID,
  };
  return { d, calls, tokens };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const headerOf = (c: Call | undefined, name: string): string | undefined =>
  (c?.init?.headers as Record<string, string> | undefined)?.[name];

describe("anonymous id", () => {
  it("is made once, stored, and reused", () => {
    const { d } = deps(json({}));
    const uuid = vi.fn(() => UUID);
    expect(anonId({ ...d, uuid })).toBe(UUID);
    expect(anonId({ ...d, uuid })).toBe(UUID);
    expect(uuid).toHaveBeenCalledTimes(1);
    expect(d.storage.get("local", STORAGE_KEYS.local.anonId)).toBe(UUID);
  });

  it("replaces a stored value that is not a UUID", () => {
    const { d } = deps(json({}));
    d.storage.set("local", STORAGE_KEYS.local.anonId, "<script>");
    expect(anonId(d)).toBe(UUID);
  });
});

describe("publish", () => {
  it("posts the code with a publish token bound to it and returns the new id", async () => {
    const { d, calls, tokens } = deps(json({ id: ID, existed: false }, 201));
    expect(await publishBowl(BOWL.code, d)).toEqual({ id: ID, existed: false });
    expect(tokens).toEqual([["publish", BOWL.code]]);
    expect(calls[0]?.url).toBe("/api/bowls");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.init?.body as string)).toEqual({
      code: BOWL.code,
      turnstile: "tok",
    });
    expect(headerOf(calls[0], HEADERS.anonId)).toBe(UUID);
    expect(calls[0]?.url).not.toContain(UUID);
  });

  it("sends nothing without a token", async () => {
    const { d, calls } = deps(json({ id: ID, existed: false }), null);
    expect(await publishBowl(BOWL.code, d)).toBeNull();
    expect(calls).toEqual([]);
  });

  it("fails quietly on an error status, an odd body or a network error", async () => {
    expect(await publishBowl(BOWL.code, deps(json({ error: {} }, 429)).d)).toBeNull();
    expect(await publishBowl(BOWL.code, deps(json({ id: 3 })).d)).toBeNull();
    const offline = deps(() => Promise.reject(new TypeError("offline"))).d;
    expect(await publishBowl(BOWL.code, offline)).toBeNull();
  });
});

describe("read a bowl", () => {
  it("sends the anonymous id and returns the checked bowl", async () => {
    const { d, calls } = deps(json(BOWL));
    expect(await getBowl(ID, d)).toEqual({ ok: true, bowl: BOWL });
    expect(calls[0]?.url).toBe(`/api/bowls/${ID}`);
    expect(headerOf(calls[0], HEADERS.anonId)).toBe(UUID);
  });

  it("tells a missing bowl from a failed read, and never asks for a malformed id", async () => {
    expect(await getBowl(ID, deps(json({ error: {} }, 404)).d)).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(await getBowl(ID, deps(json({ error: {} }, 500)).d)).toEqual({
      ok: false,
      reason: "failed",
    });
    const bad = deps(json(BOWL));
    expect(await getBowl("../../etc", bad.d)).toEqual({ ok: false, reason: "not_found" });
    expect(bad.calls).toEqual([]);
  });

  it("rejects a body that is not a bowl", () => {
    expect(parseBowl(BOWL)).toEqual(BOWL);
    expect(parseBowl(null)).toBeNull();
    expect(parseBowl({ ...BOWL, family: "unicorn" })).toBeNull();
    expect(parseBowl({ ...BOWL, allergens: ["glitter"] })).toBeNull();
    expect(parseBowl({ ...BOWL, mine: 6 })).toBeNull();
    expect(parseBowl({ ...BOWL, avg: "4.4" })).toBeNull();
    expect(parseBowl({ ...BOWL, macros: { kcal: 1 } })).toBeNull();
    expect(parseBowl({ ...BOWL, mine: null })).toEqual({ ...BOWL, mine: null });
  });
});

describe("rate", () => {
  it("posts the stars with a rate token bound to the bowl id", async () => {
    const out = { id: ID, avg: 4.5, count: 39, score: 4.3, mine: 5 };
    const { d, calls, tokens } = deps(json(out));
    expect(await rateBowl(ID, 5, d)).toEqual(out);
    expect(tokens).toEqual([["rate", ID]]);
    expect(calls[0]?.url).toBe(`/api/bowls/${ID}/rating`);
    expect(JSON.parse(calls[0]?.init?.body as string)).toEqual({ stars: 5, turnstile: "tok" });
    expect(headerOf(calls[0], HEADERS.anonId)).toBe(UUID);
  });

  it("fails on no token, an error status or a body without the new stats", async () => {
    expect(await rateBowl(ID, 3, deps(json({}), null).d)).toBeNull();
    expect(await rateBowl(ID, 3, deps(json({ error: {} }, 403)).d)).toBeNull();
    expect(await rateBowl(ID, 3, deps(json({ id: ID, avg: 4 })).d)).toBeNull();
  });
});
