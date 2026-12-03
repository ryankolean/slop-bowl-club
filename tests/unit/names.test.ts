// Spec: Reveal (naming). Names come from word lists keyed to the bowl's flavors plus slop nouns,
// are deterministic from the code, and every adjective and noun pair was reviewed by a person.
// The reviewed pairs live in the task folder; this keeps that file in sync with the lists.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { ARCHETYPES, INGREDIENTS, PRESETS, SAUCE_COMPONENTS } from "../../src/data/index.ts";
import {
  ADJECTIVES,
  COMPONENT_WORDS,
  NOUNS,
  PRESET_WORDS,
  PROTEIN_WORDS,
} from "../../src/data/names.ts";
import { bowlName } from "../../src/lib/name.ts";
import { mulberry32 } from "../../src/lib/rng.ts";
import { surpriseBowl } from "../../src/lib/surprise.ts";

// The unit project runs in jsdom, where import.meta.url is not a file URL; vitest runs from the root.
const REVIEW = resolve(process.cwd(), "docs/superpowers/plans/tasks/T16-names-review.txt");
const WORD = /^[A-Z][a-z]+(-[A-Z][a-z]+)*$/;

describe("name word lists", () => {
  it("give every sauce component, protein and preset a word", () => {
    for (const c of SAUCE_COMPONENTS) expect(COMPONENT_WORDS[c.id], c.id).toMatch(WORD);
    for (const i of INGREDIENTS.filter((x) => x.step === "protein")) {
      expect(PROTEIN_WORDS[i.id], i.id).toMatch(WORD);
    }
    for (const p of PRESETS) expect(PRESET_WORDS[p.id], p.id).toMatch(WORD);
  });

  it("hold single capitalized words with no repeats", () => {
    for (const w of [...ADJECTIVES, ...NOUNS]) expect(w).toMatch(WORD);
    expect(new Set(NOUNS).size).toBe(NOUNS.length);
    expect(new Set(ADJECTIVES).size).toBe(ADJECTIVES.length);
    const all = new Set([
      ...Object.values(COMPONENT_WORDS),
      ...Object.values(PROTEIN_WORDS),
      ...Object.values(PRESET_WORDS),
    ]);
    expect([...ADJECTIVES].sort()).toEqual([...all].sort());
  });

  it("match the reviewed list of every adjective and noun pair", () => {
    const pairs = ADJECTIVES.flatMap((a) => NOUNS.map((n) => `${a} ${n}`));
    const reviewed = readFileSync(REVIEW, "utf8")
      .split("\n")
      .filter((line) => line !== "" && !line.startsWith("#"));
    expect(reviewed).toEqual(pairs);
  });
});

describe("bowlName", () => {
  const names = (bowl: Bowl) => bowlName(bowl).replace(/^The /, "").split(" ");

  it("reads [The ]<Adjective> <Noun> from the lists", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { bowl } = surpriseBowl({ diet: "all", freeOf: [] }, mulberry32(seed));
      const [adjective, noun, ...rest] = names(bowl);
      expect(rest, bowlName(bowl)).toEqual([]);
      expect(ADJECTIVES, bowlName(bowl)).toContain(adjective);
      expect(NOUNS, bowlName(bowl)).toContain(noun);
    }
  });

  it("picks the adjective from the bowl's own flavors", () => {
    for (const a of ARCHETYPES) {
      const [adjective] = names(a.bowl);
      const sauce1 = PRESETS.find(
        (p) =>
          p.components.length === a.bowl.sauces[0]?.length &&
          p.components.every((c) => a.bowl.sauces[0]?.includes(c)),
      );
      const candidates = [
        ...a.bowl.sauces.flat().map((id) => COMPONENT_WORDS[id]),
        sauce1 ? PRESET_WORDS[sauce1.id] : undefined,
        PROTEIN_WORDS[a.bowl.protein[0]?.id ?? ""],
      ];
      expect(candidates, a.slug).toContain(adjective);
    }
  });

  it("ignores sauce component order but not the bowl", () => {
    const bowl = ARCHETYPES[1]?.bowl as Bowl;
    const shuffled: Bowl = {
      ...bowl,
      sauces: bowl.sauces.map((s) => [...s.slice(2), ...s.slice(0, 2)]),
    };
    expect(bowlName(shuffled)).toBe(bowlName(bowl));
    const all = new Set(ARCHETYPES.map((a) => bowlName(a.bowl)));
    expect(all.size).toBeGreaterThanOrEqual(10);
  });
});
