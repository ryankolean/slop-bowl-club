// @vitest-environment node
// scripts/postbuild.d/20-sitemap.mjs: production keeps robots.txt and the sitemap; a preview build
// (SBC_NOINDEX=1) disallows crawling and marks every static response noindex (SUMMIT-535).
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const script = join(import.meta.dirname, "../../scripts/postbuild.d/20-sitemap.mjs");
const publicDir = join(import.meta.dirname, "../../public");
const ORIGIN = "https://sbc.example";
const HEADERS = readFileSync(join(publicDir, "_headers"), "utf8");
const ROBOTS = readFileSync(join(publicDir, "robots.txt"), "utf8");

const PROD_ROBOTS = ROBOTS.replace(/^Sitemap:.*$/m, `Sitemap: ${ORIGIN}/sitemap.xml`);
const SITEMAP = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  `  <url><loc>${ORIGIN}/</loc></url>`,
  `  <url><loc>${ORIGIN}/build</loc></url>`,
  `  <url><loc>${ORIGIN}/about</loc></url>`,
  `  <url><loc>${ORIGIN}/bowls/green-goddess</loc></url>`,
  "</urlset>",
  "",
].join("\n");

let dist: string;
const read = (f: string) => readFileSync(join(dist, f), "utf8");

function run(noindex: string | undefined) {
  const env: NodeJS.ProcessEnv = { ...process.env, VITE_SITE_ORIGIN: ORIGIN };
  delete env["SBC_NOINDEX"];
  if (noindex !== undefined) env["SBC_NOINDEX"] = noindex;
  return spawnSync(process.execPath, [script, "--dist", dist], { encoding: "utf8", env });
}

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), "sbc-sitemap-"));
  mkdirSync(join(dist, "bowls"));
  writeFileSync(join(dist, "bowls", "green-goddess.html"), "<!doctype html>");
  writeFileSync(join(dist, "robots.txt"), ROBOTS);
  writeFileSync(join(dist, "_headers"), HEADERS);
});
afterEach(() => {
  rmSync(dist, { recursive: true, force: true });
});

describe("sitemap postbuild", () => {
  it("production: absolute Sitemap line, full sitemap, _headers untouched", () => {
    for (const flag of [undefined, "", "0"]) {
      const r = run(flag);
      expect(r.status, r.stderr).toBe(0);
      expect(read("robots.txt")).toBe(PROD_ROBOTS);
      expect(read("sitemap.xml")).toBe(SITEMAP);
      expect(read("_headers")).toBe(HEADERS);
    }
  });

  it("preview: robots disallows everything and names no sitemap", () => {
    const r = run("1");
    expect(r.status, r.stderr).toBe(0);
    const robots = read("robots.txt");
    expect(robots).toBe("User-agent: *\nDisallow: /\n");
    expect(robots).not.toMatch(/Sitemap:/i);
    expect(robots).not.toMatch(/Allow: \/\s*$/m);
  });

  it("preview: every static path gets X-Robots-Tag noindex, security headers kept", () => {
    expect(run("1").status).toBe(0);
    const headers = read("_headers");
    expect(headers.startsWith(HEADERS)).toBe(true);
    expect(headers.slice(HEADERS.length)).toMatch(/^\n?\/\*\n {2}X-Robots-Tag: noindex\n$/);
  });

  it("preview is idempotent", () => {
    run("1");
    const robots = read("robots.txt");
    const headers = read("_headers");
    expect(run("1").status).toBe(0);
    expect(read("robots.txt")).toBe(robots);
    expect(read("_headers")).toBe(headers);
  });
});
