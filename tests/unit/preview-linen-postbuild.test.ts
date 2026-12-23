// @vitest-environment node
/// <reference types="node" />
// scripts/postbuild.d/40-preview-linen.mjs (T65): preview-deploy.yml runs main's art:manifest on this
// branch's src, and main's script still needs a linen placeholder. Only a preview build adds one.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { manifest, placeholders } from "../../src/art/manifest.ts";
import { SHARED_ART_IDS } from "../../src/art/types.ts";

const repo = join(import.meta.dirname, "../..");
const SCRIPT = join(repo, "scripts/postbuild.d/40-preview-linen.mjs");
const source = join(repo, "src/art/placeholders");

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sbc-linen-"));
  cpSync(source, dir, { recursive: true });
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function run(noindex?: string): number | null {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env["SBC_NOINDEX"];
  if (noindex !== undefined) env["SBC_NOINDEX"] = noindex;
  return spawnSync(process.execPath, [SCRIPT, "--placeholders", dir], { env }).status;
}
const credits = (at: string): { id: string }[] =>
  JSON.parse(readFileSync(join(at, "credits.json"), "utf8")) as { id: string }[];
const linenCredits = (at: string) => credits(at).filter((c) => c.id === "linen");

describe("the linen placeholder main's preview job needs", () => {
  it("is added with one credit in a preview build, also when run twice", () => {
    expect(run("1")).toBe(0);
    expect(run("1")).toBe(0);
    expect(readFileSync(join(dir, "linen.webp"), "latin1").slice(8, 12)).toBe("WEBP");
    expect(linenCredits(dir)).toHaveLength(1);
    expect(credits(dir)).toHaveLength(credits(source).length + 1);
  });

  it("is not added by any other build", () => {
    expect(run()).toBe(0);
    expect(readdirSync(dir).sort()).toEqual(readdirSync(source).sort());
    expect(readFileSync(join(dir, "credits.json"), "utf8")).toBe(
      readFileSync(join(source, "credits.json"), "utf8"),
    );
  });

  it("is in neither this branch's art, its manifest, its shared ids nor its credits", () => {
    expect(existsSync(join(source, "linen.webp"))).toBe(false);
    expect(existsSync(join(repo, "src/art/kits/linen"))).toBe(false);
    expect(linenCredits(source)).toEqual([]);
    expect(linenCredits(join(repo, "src/art"))).toEqual([]);
    expect(Object.keys({ ...manifest, ...placeholders })).not.toContain("linen");
    expect(SHARED_ART_IDS).not.toContain("linen");
    expect(readFileSync(join(repo, "docs/credits.md"), "utf8")).not.toMatch(/linen/i);
  });
});
