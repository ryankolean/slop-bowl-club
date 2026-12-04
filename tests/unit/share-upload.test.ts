// T36: the link-preview upload (spec: Sharing > Unique-bowl image cache, Upload guards; Empty,
// loading and error states > Offline; C11 image routes). Every dependency is a fake, so each branch
// of HEAD, render, re-encode, Turnstile and PUT is pinned without a browser.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HEADERS, PREVIEW, STORAGE_KEYS } from "../../src/contracts/constants.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { encode } from "../../src/lib/codec.ts";
import type { StorageAdapter } from "../../src/platform/types.ts";
import {
  REENCODE_QUALITY,
  UPLOADED_MAX,
  uploadPreview,
  type UploadDeps,
} from "../../src/share/upload.ts";

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const CODE = encode(BOWL);
const DERIVED = deriveBowl(BOWL);
const VER = "abc12345";
const KEY = `v${VER}/${CODE}.jpg`;

const jpeg = (bytes: number) => new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });
const json = (status: number, code: string) =>
  new Response(JSON.stringify({ error: { code, message: "x" } }), { status });

// Each run gets its own storage, so one test can hold two independent browsers.
function memoryStorage(): StorageAdapter {
  const m = new Map<string, string>();
  return {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- C10 signature
    get<T>(area: string, key: string): T | null {
      const raw = m.get(`${area}:${key}`);
      return raw === undefined ? null : (JSON.parse(raw) as T);
    },
    set: (area, key, v) => {
      m.set(`${area}:${key}`, JSON.stringify(v));
      return true;
    },
    remove: (area, key) => {
      m.delete(`${area}:${key}`);
    },
  };
}

type Call = {
  url: string;
  method: string;
  headers: Record<string, string> | undefined;
  body: unknown;
};

function deps(over: Partial<UploadDeps> & { replies?: (Response | Error)[] } = {}) {
  const calls: Call[] = [];
  const replies = [
    ...(over.replies ?? [new Response(null, { status: 404 }), new Response(null, { status: 201 })]),
  ];
  const d: UploadDeps = {
    fetch: vi.fn((input: string, init?: RequestInit) => {
      calls.push({
        url: input,
        method: init?.method ?? "GET",
        headers: init?.headers as Record<string, string> | undefined,
        body: init?.body,
      });
      const r = replies.shift() ?? new Response(null, { status: 500 });
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    }) as unknown as typeof fetch,
    storage: memoryStorage(),
    artVersion: VER,
    render: vi.fn(() => Promise.resolve(jpeg(1000))),
    reencode: vi.fn(() => Promise.resolve(jpeg(500))),
    token: vi.fn(() => Promise.resolve("tok")),
    online: () => true,
    waitOnline: vi.fn(() => Promise.resolve()),
    ...over,
  };
  return { d, calls };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("preview upload", () => {
  it("HEADs, renders, gets an img token bound to the code and PUTs the JPEG", async () => {
    const { d, calls } = deps();
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("stored");
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      `HEAD /img/${KEY}`,
      `PUT /api/img/v${VER}/${CODE}`,
    ]);
    expect(d.token).toHaveBeenCalledWith("img", CODE);
    expect(calls[1]?.headers).toEqual({
      "Content-Type": "image/jpeg",
      [HEADERS.turnstileToken]: "tok",
    });
    expect(calls[1]?.body).toBeInstanceOf(Blob);
    expect(d.storage.get("local", STORAGE_KEYS.local.uploaded)).toEqual([KEY]);
  });

  it("skips a code this browser already uploaded, with no request at all", async () => {
    const { d, calls } = deps();
    d.storage.set("local", STORAGE_KEYS.local.uploaded, [KEY]);
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("skipped");
    expect(calls).toEqual([]);
  });

  it("stops at a stored image (HEAD 200) and remembers it", async () => {
    const { d, calls } = deps({ replies: [new Response(null, { status: 200 })] });
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("exists");
    expect(calls).toHaveLength(1);
    expect(d.render).not.toHaveBeenCalled();
    expect(d.storage.get("local", STORAGE_KEYS.local.uploaded)).toEqual([KEY]);
  });

  it("re-encodes a preview over 200 KB once, then uploads it", async () => {
    const { d, calls } = deps({ render: vi.fn(() => Promise.resolve(jpeg(PREVIEW.maxBytes + 1))) });
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("stored");
    expect(d.reencode).toHaveBeenCalledTimes(1);
    expect(vi.mocked(d.reencode).mock.calls[0]?.[1]).toBe(REENCODE_QUALITY);
    expect((calls[1]?.body as Blob).size).toBe(500);
  });

  it("skips the upload when the re-encode is still over the cap", async () => {
    const big = () => Promise.resolve(jpeg(PREVIEW.maxBytes + 1));
    const { d, calls } = deps({ render: vi.fn(big), reencode: vi.fn(big) });
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("too-large");
    expect(calls).toHaveLength(1);
    expect(d.token).not.toHaveBeenCalled();
    // The same art renders the same bytes: it never tries this bowl again.
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("skipped");
    expect(d.render).toHaveBeenCalledTimes(1);
  });

  it("fails silently when Turnstile gives no token, and tries again next time", async () => {
    const { d, calls } = deps({ token: vi.fn(() => Promise.resolve(null)) });
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("no-token");
    expect(calls).toHaveLength(1);
    expect(d.storage.get("local", STORAGE_KEYS.local.uploaded)).toBeNull();
  });

  it("reads 409 exists as done, and 409 stale_version as a failure to forget", async () => {
    const exists = deps({ replies: [new Response(null, { status: 404 }), json(409, "exists")] });
    expect(await uploadPreview(CODE, BOWL, DERIVED, exists.d)).toBe("exists");
    expect(exists.d.storage.get("local", STORAGE_KEYS.local.uploaded)).toEqual([KEY]);
    const stale = deps({
      artVersion: "old0001",
      replies: [new Response(null, { status: 404 }), json(409, "stale_version")],
    });
    expect(await uploadPreview(CODE, BOWL, DERIVED, stale.d)).toBe("failed");
    expect(stale.d.storage.get("local", STORAGE_KEYS.local.uploaded)).toBeNull();
    // This bundle is out of date for the rest of the session: no more renders, tokens or PUTs.
    const other = encode({ ...BOWL, veg: [] });
    expect(await uploadPreview(other, BOWL, DERIVED, stale.d)).toBe("skipped");
    expect(stale.calls).toHaveLength(2);
    expect(stale.d.render).toHaveBeenCalledTimes(1);
  });

  it("remembers a deny-listed archetype (403 forbidden) so it never asks again", async () => {
    const { d } = deps({ replies: [new Response(null, { status: 404 }), json(403, "forbidden")] });
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("denied");
    expect(d.storage.get("local", STORAGE_KEYS.local.uploaded)).toEqual([KEY]);
    const failed = deps({
      replies: [new Response(null, { status: 404 }), json(403, "turnstile_failed")],
    });
    expect(await uploadPreview(CODE, BOWL, DERIVED, failed.d)).toBe("failed");
    expect(failed.d.storage.get("local", STORAGE_KEYS.local.uploaded)).toBeNull();
  });

  it("does nothing more after an unexpected HEAD status or a 429", async () => {
    const head = deps({ replies: [new Response(null, { status: 503 })] });
    expect(await uploadPreview(CODE, BOWL, DERIVED, head.d)).toBe("failed");
    expect(head.d.render).not.toHaveBeenCalled();
    const limited = deps({
      replies: [new Response(null, { status: 404 }), json(429, "rate_limited")],
    });
    expect(await uploadPreview(CODE, BOWL, DERIVED, limited.d)).toBe("failed");
  });

  it("waits for the connection when offline, then retries once", async () => {
    let online = false;
    const waitOnline = vi.fn(() => {
      online = true;
      return Promise.resolve();
    });
    const { d, calls } = deps({ online: () => online, waitOnline });
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("stored");
    expect(waitOnline).toHaveBeenCalledTimes(1);
    expect(calls.map((c) => c.method)).toEqual(["HEAD", "PUT"]);
  });

  it("retries once when the network drops mid-upload, and gives up after that", async () => {
    const drop = new TypeError("Failed to fetch");
    const once = deps({
      replies: [
        new Response(null, { status: 404 }),
        drop,
        new Response(null, { status: 404 }),
        new Response(null, { status: 201 }),
      ],
    });
    expect(await uploadPreview(CODE, BOWL, DERIVED, once.d)).toBe("stored");
    // Still online after the drop: no "online" event will come, so it retries straight away.
    expect(once.d.waitOnline).not.toHaveBeenCalled();
    const twice = deps({ replies: [drop, drop] });
    expect(await uploadPreview(CODE, BOWL, DERIVED, twice.d)).toBe("failed");
  });

  it("waits for the connection when it drops mid-upload and the browser goes offline", async () => {
    let online = true;
    const waitOnline = vi.fn(() => {
      online = true;
      return Promise.resolve();
    });
    const replies = [
      new Response(null, { status: 404 }),
      new TypeError("Failed to fetch"),
      new Response(null, { status: 404 }),
      new Response(null, { status: 201 }),
    ];
    const { d, calls } = deps({ online: () => online, waitOnline, replies });
    const send = d.fetch;
    d.fetch = ((input: string, init?: RequestInit) => {
      if (init?.method === "PUT" && !calls.some((c) => c.method === "PUT")) online = false;
      return send(input, init);
    }) as typeof fetch;
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("stored");
    expect(waitOnline).toHaveBeenCalledTimes(1);
    expect(calls.map((c) => c.method)).toEqual(["HEAD", "PUT", "HEAD", "PUT"]);
  });

  it("never throws when rendering fails", async () => {
    const { d } = deps({ render: vi.fn(() => Promise.reject(new Error("no canvas"))) });
    expect(await uploadPreview(CODE, BOWL, DERIVED, d)).toBe("failed");
  });

  it("keeps the uploaded list bounded, newest last", async () => {
    const { d } = deps();
    const old = Array.from({ length: UPLOADED_MAX }, (_, i) => `v${VER}/old${String(i)}.jpg`);
    d.storage.set("local", STORAGE_KEYS.local.uploaded, old);
    await uploadPreview(CODE, BOWL, DERIVED, d);
    const list = d.storage.get<string[]>("local", STORAGE_KEYS.local.uploaded) ?? [];
    expect(list).toHaveLength(UPLOADED_MAX);
    expect(list.at(-1)).toBe(KEY);
    expect(list[0]).toBe(`v${VER}/old1.jpg`);
  });
});
