// Shared fixtures for the T33 image API tests: JPEG bytes, bowl codes and a mocked siteverify.
import { vi } from "vitest";
import type { Bowl, Portion } from "../../src/contracts/domain.ts";
import { ARCHETYPES } from "../../src/data/archetypes.ts";
import { codeOf } from "../../src/data/registry.ts";
import { encode } from "../../src/lib/codec.ts";

// A minimal JPEG: SOI, an APP0 segment, a SOF0 frame header with the size, then filler.
export function jpeg(w = 1200, h = 630, total = 2000, sof = 0xc0): ArrayBuffer {
  const head = [
    0xff,
    0xd8,
    0xff,
    0xe0,
    0x00,
    0x06,
    0x4a,
    0x46,
    0x49,
    0x46,
    0xff,
    sof,
    0x00,
    0x11,
    0x08,
    h >> 8,
    h & 0xff,
    w >> 8,
    w & 0xff,
    0x03,
  ];
  const b = new Uint8Array(Math.max(total, head.length + 2)).fill(0x55);
  b.set(head);
  return b.buffer;
}

// A bowl that is valid but not an archetype: the first archetype with an extra base portion.
export const customBowl: Bowl = (() => {
  const a = ARCHETYPES[0]?.bowl;
  if (!a) throw new Error("no archetypes");
  return { ...a, base: a.base.map((p) => ({ ...p, portion: "extra" as const })) };
})();
export const customCode = encode(customBowl);

const PORTIONS: readonly Portion[] = ["light", "regular", "extra"];
const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

// The C3 wire format written without sorting sauce components, to build non-canonical codes.
export function writeUnsorted(bowl: Bowl): string {
  const bits: number[] = [];
  const put = (v: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1);
  };
  put(1, 8);
  for (const step of ["base", "protein", "veg"] as const) {
    put(bowl[step].length, 4);
    for (const p of bowl[step]) {
      put(codeOf(p.id), 8);
      put(PORTIONS.indexOf(p.portion), 2);
    }
  }
  put(bowl.sauces.length, 4);
  for (const s of bowl.sauces) {
    put(s.length, 4);
    for (const id of s) put(codeOf(id), 8);
  }
  while (bits.length % 8) bits.push(0);
  while (bits.length % 6) bits.push(0);
  let out = "";
  for (let i = 0; i < bits.length; i += 6) {
    out += B64URL.charAt(bits.slice(i, i + 6).reduce((v, bit) => (v << 1) | bit, 0));
  }
  return out;
}

export type SiteverifyCall = { url: string; form: FormData };

// Replaces global fetch for one test: siteverify answers `body`; any other URL fails the test.
export function mockSiteverify(body: Record<string, unknown> | (() => Promise<Response>)) {
  const calls: SiteverifyCall[] = [];
  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url !== "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
      throw new Error(`unexpected fetch ${url}`);
    }
    calls.push({ url, form: init?.body as FormData });
    if (typeof body === "function") return body();
    return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
  });
  return { calls, spy };
}
