// T02a: the first-party loader 30-beacon.mjs writes. Visitors get Cloudflare's beacon with the
// page's token; a Lighthouse lab run (PSI marks its user agent "Chrome-Lighthouse") does not, so a
// report request that PSI blocks never reaches the console as an error.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInThisContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const script = join(import.meta.dirname, "../../scripts/postbuild.d/30-beacon.mjs");
const TOKEN = "0123456789abcdef0123456789abcdef";
const CONFIG = JSON.stringify({ token: TOKEN });
const BEACON_SRC = "https://static.cloudflareinsights.com/beacon.min.js";
const VISITOR_UA =
  "Mozilla/5.0 (Linux; Android 11; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36";
const PSI_UA =
  "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse";

let dist: string;
let loader: string;

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), "sbc-beacon-loader-"));
  writeFileSync(join(dist, "index.html"), "<!doctype html><html><body></body></html>");
  const env: NodeJS.ProcessEnv = { ...process.env, VITE_CF_BEACON_TOKEN: TOKEN };
  const r = spawnSync(process.execPath, [script, "--dist", dist], { encoding: "utf8", env });
  expect(r.status).toBe(0);
  loader = readFileSync(join(dist, "cf-beacon.js"), "utf8");
  document.body.innerHTML = "";
  const tag = document.createElement("script");
  tag.src = "/cf-beacon.js";
  tag.setAttribute("data-cf-beacon", CONFIG);
  document.body.append(tag);
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dist, { recursive: true, force: true });
});

function runLoader(userAgent: string) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  runInThisContext(loader);
  return [...document.querySelectorAll<HTMLScriptElement>(`script[src="${BEACON_SRC}"]`)];
}

describe("beacon loader", () => {
  it("adds one deferred Cloudflare beacon with the page's token for a visitor", () => {
    const added = runLoader(VISITOR_UA);
    expect(added).toHaveLength(1);
    expect(added[0]?.defer).toBe(true);
    expect(added[0]?.getAttribute("data-cf-beacon")).toBe(CONFIG);
    // The beacon reads its config from its own tag, or the first tag with the attribute.
    expect(document.querySelector("script[data-cf-beacon]")).toBe(added[0]);
  });

  it("adds no beacon in a Lighthouse run", () => {
    expect(runLoader(PSI_UA)).toHaveLength(0);
  });
});
