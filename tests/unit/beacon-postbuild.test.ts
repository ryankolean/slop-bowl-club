// @vitest-environment node
// scripts/postbuild.d/30-beacon.mjs: the Cloudflare Web Analytics beacon, deferred, only with a token.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SECURITY_HEADERS } from "../../src/contracts/api.ts";

const script = join(import.meta.dirname, "../../scripts/postbuild.d/30-beacon.mjs");
const TOKEN = "0123456789abcdef0123456789abcdef";
const PAGE = "<!doctype html><html><head><title>x</title></head><body><div></div></body></html>";
// T02a: pages load a first-party loader that adds Cloudflare's beacon (tests/unit/beacon-loader.test.ts).
const BEACON =
  /<script defer src="\/cf-beacon\.js" data-cf-beacon='\{"token":"([^"]+)"\}'><\/script>/g;
const loaderFile = () => join(dist, "cf-beacon.js");

let dist: string;
const pages = () => [join(dist, "index.html"), join(dist, "bowls", "green-goddess", "index.html")];

function run(token: string | undefined) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env["VITE_CF_BEACON_TOKEN"];
  if (token !== undefined) env["VITE_CF_BEACON_TOKEN"] = token;
  return spawnSync(process.execPath, [script, "--dist", dist], { encoding: "utf8", env });
}

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), "sbc-beacon-"));
  mkdirSync(join(dist, "bowls", "green-goddess"), { recursive: true });
  for (const p of pages()) writeFileSync(p, PAGE);
});
afterEach(() => {
  rmSync(dist, { recursive: true, force: true });
});

describe("beacon postbuild", () => {
  it("leaves every page untouched when the token is unset or empty", () => {
    for (const token of [undefined, ""]) {
      const r = run(token);
      expect(r.status).toBe(0);
      for (const p of pages()) expect(readFileSync(p, "utf8")).toBe(PAGE);
      expect(existsSync(loaderFile())).toBe(false);
    }
  });

  it("injects one deferred beacon before </body> in every HTML page", () => {
    expect(run(TOKEN).status).toBe(0);
    for (const p of pages()) {
      const html = readFileSync(p, "utf8");
      const found = [...html.matchAll(BEACON)];
      expect(found).toHaveLength(1);
      expect(found[0]?.[1]).toBe(TOKEN);
      expect(html.indexOf("cf-beacon.js")).toBeLessThan(html.indexOf("</body>"));
      expect(html).not.toContain("static.cloudflareinsights.com");
    }
  });

  it("writes the loader, which adds the Cloudflare beacon and holds no token", () => {
    expect(run(TOKEN).status).toBe(0);
    const loader = readFileSync(loaderFile(), "utf8");
    expect(loader).toContain("https://static.cloudflareinsights.com/beacon.min.js");
    expect(loader).not.toContain(TOKEN);
  });

  it("is idempotent", () => {
    run(TOKEN);
    run(TOKEN);
    for (const p of pages()) expect([...readFileSync(p, "utf8").matchAll(BEACON)]).toHaveLength(1);
  });

  it("fails on a malformed token without printing it", () => {
    const evil = `abc'"><script>alert(1)</script>`;
    const r = run(evil);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).not.toContain(evil);
    for (const p of pages()) expect(readFileSync(p, "utf8")).toBe(PAGE);
  });

  it("never prints the token on success", () => {
    const r = run(TOKEN);
    expect(r.stdout + r.stderr).not.toContain(TOKEN);
  });

  it("is allowed by the CSP: script host and the beacon's report host", () => {
    const csp = SECURITY_HEADERS["Content-Security-Policy"] ?? "";
    const directive = (name: string) =>
      csp
        .split(";")
        .map((d) => d.trim())
        .find((d) => d.startsWith(`${name} `)) ?? "";
    expect(directive("script-src").split(" ")).toContain("https://static.cloudflareinsights.com");
    expect(directive("connect-src").split(" ")).toContain("https://cloudflareinsights.com");
  });
});
