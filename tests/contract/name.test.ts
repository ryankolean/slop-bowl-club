// Contract C4, name.ts (T16). Spec: Reveal. The bowl name is generated from word lists and is
// deterministic from the bowl code (encode(bowl)), so a shared link shows the same name.
// Exact names are pinned later in golden-archetypes.json by T16 (see derive.test.ts).
import { describe, expect } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import * as N from "../../src/lib/name.ts";
import { contractIt } from "./helpers.ts";

const first = ARCHETYPES[0]?.bowl as Bowl;

describe("C4 bowlName", () => {
  contractIt(N, "names a bowl with real words, not the placeholder", () => {
    for (const a of ARCHETYPES) {
      const name = N.bowlName(a.bowl);
      expect(name.trim(), a.slug).toBe(name);
      expect(name, a.slug).toMatch(/\S \S/);
      expect(name, a.slug).not.toBe("Untitled slop");
      expect(name, a.slug).not.toMatch(/undefined|null|NaN/);
    }
  });

  contractIt(N, "gives the same name for the same code", () => {
    const copy: Bowl = structuredClone(first);
    expect(N.bowlName(copy)).toBe(N.bowlName(first));
    // Components within a sauce are sorted by code on the wire, so their order is not identity.
    const reordered: Bowl = { ...copy, sauces: copy.sauces.map((s) => [...s].reverse()) };
    expect(N.bowlName(reordered)).toBe(N.bowlName(first));
    expect(N.bowlName(first)).not.toBe("Untitled slop");
  });

  contractIt(N, "varies across bowls", () => {
    const names = new Set(ARCHETYPES.map((a) => N.bowlName(a.bowl)));
    expect(names.size).toBeGreaterThanOrEqual(6);
  });
});
