// The spec's CSP, nosniff and referrer policy on both route types: Worker routes (set in code) and
// static assets (public/_headers, which Workers Static Assets applies without running the Worker).
import { beforeEach, describe, expect, it } from "vitest";
import { SECURITY_HEADERS } from "../../src/contracts/api.ts";
import { call, migrate, testEnv } from "./helpers.ts";
import headersFile from "../../public/_headers?raw";

// _headers format: an unindented URL pattern, then indented `Name: value` lines.
function parseHeadersFile(text: string): Record<string, Record<string, string>> {
  const rules: Record<string, Record<string, string>> = {};
  let current: Record<string, string> | undefined;
  for (const line of text.split("\n")) {
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      current = {};
      rules[line.trim()] = current;
      continue;
    }
    const at = line.indexOf(":");
    if (current && at > 0) current[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return rules;
}

const assetsStub = {
  fetch: () =>
    Promise.resolve(new Response("<!doctype html><title>shell</title>", { status: 200 })),
} as unknown as Fetcher;

const WORKER_ROUTES: [string, RequestInit?][] = [
  ["http://localhost/api/health"],
  ["http://localhost/api/nope"],
  ["http://localhost/api/health", { method: "DELETE" }],
  ["http://localhost/api/bowls"],
  ["http://localhost/api/events", { method: "POST" }],
  ["http://localhost/img/vabc/xyz.jpg"],
  ["http://localhost/s/abc"],
  ["http://localhost/b/abc"],
  ["http://localhost/api/admin/img/vabc/x.jpg", { method: "PUT" }],
  ["http://localhost/some/static/file.js"],
];

beforeEach(migrate);

describe("security headers on Worker routes", () => {
  for (const [url, init] of WORKER_ROUTES) {
    it(`sets the CSP, nosniff and referrer policy on ${init?.method ?? "GET"} ${new URL(url).pathname}`, async () => {
      const res = await call(url, init, testEnv({ ASSETS: assetsStub }));
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
        expect(res.headers.get(name), name).toBe(value);
      }
    });
  }

  it("does not let an asset response drop or change the security headers", async () => {
    const loose = {
      fetch: () =>
        Promise.resolve(
          new Response("x", {
            headers: { "content-security-policy": "default-src *", "x-content-type-options": "" },
          }),
        ),
    } as unknown as Fetcher;
    const res = await call("http://localhost/s/abc", undefined, testEnv({ ASSETS: loose }));
    expect(res.headers.get("content-security-policy")).toBe(
      SECURITY_HEADERS["Content-Security-Policy"],
    );
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("security headers on static assets", () => {
  it("applies exactly SECURITY_HEADERS to every static path in public/_headers", () => {
    const rules = parseHeadersFile(headersFile);
    expect(Object.keys(rules)).toEqual(["/*"]);
    expect(rules["/*"]).toEqual(SECURITY_HEADERS);
  });
});
