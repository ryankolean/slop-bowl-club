import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// Types `exports.default` as the Worker entry. T12 may move this next to the Env contract.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: typeof import("../../worker/index");
    }
  }
}

describe("GET /api/health", () => {
  it("returns ok true as JSON", async () => {
    const res = await exports.default.fetch("http://localhost/api/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(await res.json()).toEqual({ ok: true });
  });

  it("answers an unknown api route with a JSON 404", async () => {
    const res = await exports.default.fetch("http://localhost/api/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: "bad_request", message: "Unknown endpoint." },
    });
  });
});
