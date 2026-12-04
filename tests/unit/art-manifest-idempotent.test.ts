// @vitest-environment node
/// <reference types="node" />
// T01a (SUMMIT-533): wrangler dev runs art:manifest as its custom build and watches src/, so a
// run that rewrites unchanged generated files fires the watcher again and loops forever.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const repo = join(import.meta.dirname, "../..");
const script = join(repo, "scripts/art/build-manifest.mjs");
const GENERATED = ["manifest.ts", "credits.json", "version.ts"];
// A fixed past time, so a rewrite shows up as an mtime change whatever the clock resolution.
const PAST = new Date("2020-01-01T00:00:00Z");

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function artTree(): string {
  const root = mkdtempSync(join(tmpdir(), "sbc-art-idem-"));
  roots.push(root);
  cpSync(join(repo, "src/art"), join(root, "src/art"), {
    recursive: true,
    filter: (src) => !GENERATED.some((g) => src === join(repo, "src/art", g)),
  });
  return root;
}

function build(root: string): void {
  execFileSync(process.execPath, [script, "--root", root]);
}

function snapshot(root: string): Record<string, { content: string; mtimeMs: number }> {
  return Object.fromEntries(
    GENERATED.map((g) => {
      const path = join(root, "src/art", g);
      return [g, { content: readFileSync(path, "utf8"), mtimeMs: statSync(path).mtimeMs }];
    }),
  );
}

function ageGenerated(root: string): void {
  for (const g of GENERATED) utimesSync(join(root, "src/art", g), PAST, PAST);
}

describe("art:manifest writes only what changed", () => {
  it("leaves every generated file untouched when the inputs are unchanged", () => {
    const root = artTree();
    build(root);
    ageGenerated(root);
    const before = snapshot(root);

    build(root);

    expect(snapshot(root)).toEqual(before);
  });

  it("still rewrites the files whose content changes", () => {
    const root = artTree();
    build(root);
    ageGenerated(root);
    const before = snapshot(root);

    // Any src/art input feeds ART_VERSION; the manifest and credits stay the same.
    cpSync(join(root, "src/art/types.ts"), join(root, "src/art/extra-input.ts"));
    build(root);

    const after = snapshot(root);
    expect(after["version.ts"]?.content).not.toBe(before["version.ts"]?.content);
    expect(after["version.ts"]?.mtimeMs).not.toBe(PAST.getTime());
    expect(after["manifest.ts"]).toEqual(before["manifest.ts"]);
    expect(after["credits.json"]).toEqual(before["credits.json"]);
  });
});
