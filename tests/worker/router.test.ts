// Every route in the spec's API table (M1 and M2) is registered; routes built by later tasks answer
// 501 with the C11 ApiError shape until their handler lands.
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError } from "../../src/contracts/api.ts";
import { call, migrate, testEnv } from "./helpers.ts";

type Route = [method: string, path: string];

// Spec, "API (Worker)", with sample values for the path parameters.
const M1_PENDING: Route[] = [
  ["GET", "/img/vabc12345/somecode.jpg"],
  ["HEAD", "/img/vabc12345/somecode.jpg"],
  ["PUT", "/api/img/vabc12345/somecode"],
  ["DELETE", "/api/img/vabc12345/somecode"],
  ["POST", "/api/events"],
  ["GET", "/api/stats"],
];
const M2: Route[] = [
  ["POST", "/api/bowls"],
  ["GET", "/api/bowls"],
  ["GET", "/api/bowls/abc123"],
  ["POST", "/api/bowls/abc123/rating"],
  ["DELETE", "/api/bowls/abc123"],
  ["GET", "/api/leaderboard"],
  ["GET", "/b/abc123"],
];

const seen: string[] = [];
const assets = {
  fetch: (input: Request | string) => {
    seen.push(new URL(typeof input === "string" ? input : input.url).pathname);
    return Promise.resolve(
      new Response("<!doctype html><title>shell</title>", {
        headers: { "content-type": "text/html" },
      }),
    );
  },
} as unknown as Fetcher;

beforeEach(async () => {
  seen.length = 0;
  await migrate();
});

async function errorOf(res: Response): Promise<ApiError["error"]> {
  return (await res.json<ApiError>()).error;
}

describe("router", () => {
  for (const [method, path] of [...M1_PENDING, ...M2]) {
    it(`registers ${method} ${path} as a 501 until its task builds it`, async () => {
      const res = await call(`http://localhost${path}`, { method }, testEnv({ ASSETS: assets }));
      expect(res.status).toBe(501);
      if (method !== "HEAD") {
        expect(res.headers.get("content-type")).toContain("application/json");
        expect(await errorOf(res)).toEqual({ code: "internal", message: "Not built yet." });
      }
    });
  }

  it("answers a known path with the wrong method with a 405 ApiError", async () => {
    const res = await call("http://localhost/api/leaderboard", { method: "POST" });
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("GET");
    expect((await errorOf(res)).code).toBe("bad_request");
  });

  it("answers an unknown api path with a 404 ApiError", async () => {
    const res = await call("http://localhost/api/bowls/abc/nope");
    expect(res.status).toBe(404);
    expect(await errorOf(res)).toEqual({ code: "not_found", message: "Unknown endpoint." });
  });

  it("serves the SPA shell for /s/:code, never cached as a crawler page", async () => {
    const res = await call(
      "http://localhost/s/abc-DEF_123",
      undefined,
      testEnv({ ASSETS: assets }),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("<title>shell</title>");
    expect(seen).toEqual(["/"]);
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
  });

  it("hands any other path to the static assets", async () => {
    const res = await call("http://localhost/build", undefined, testEnv({ ASSETS: assets }));
    expect(res.status).toBe(200);
    expect(seen).toEqual(["/build"]);
  });
});
