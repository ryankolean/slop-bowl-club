// T39a (SUMMIT-529): clipboard writes go only through `src/platform/clipboard.ts`, as AGENTS.md
// requires for every platform feature. A source scan, so a new direct call anywhere fails here.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = "src";
const PLATFORM = join(SRC, "platform");
const DIRECT = [
  // navigator.clipboard, navigator?.clipboard
  /navigator\s*\??\.\s*clipboard\b/,
  // navigator["clipboard"]
  /navigator\s*\[\s*["'`]clipboard["'`]\s*\]/,
  // "clipboard" in navigator
  /["'`]clipboard["'`]\s+in\s+navigator/,
  // const { clipboard } = navigator
  /\{[^}]*\bclipboard\b[^}]*\}\s*=\s*(?:window\.|globalThis\.)?navigator\b/,
  // the legacy copy path
  /execCommand\s*\(\s*["'`]copy["'`]/,
];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return path === PLATFORM ? [] : sources(path);
    return /\.[cm]?[jt]sx?$/.test(e.name) ? [path] : [];
  });
}

describe("clipboard adapter only", () => {
  it("finds the scanned files", () => {
    expect(sources(SRC)).toContain(join(SRC, "pages", "My.tsx"));
  });

  it("catches each direct form", () => {
    const samples = [
      "await navigator.clipboard.writeText(x)",
      "navigator?.clipboard?.writeText(x)",
      'navigator["clipboard"].writeText(x)',
      'if ("clipboard" in navigator) {}',
      "const { clipboard } = navigator;",
      'document.execCommand("copy")',
    ];
    for (const s of samples)
      expect(
        DIRECT.some((re) => re.test(s)),
        s,
      ).toBe(true);
  });

  it("has no direct Clipboard API use outside src/platform", () => {
    const offenders = sources(SRC).filter((f) => {
      const text = readFileSync(f, "utf8");
      return DIRECT.some((re) => re.test(text));
    });
    expect(offenders).toEqual([]);
  });
});
