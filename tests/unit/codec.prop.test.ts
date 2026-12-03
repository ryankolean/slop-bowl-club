// @vitest-environment node
// Property checks for the C3 share codec: 10k generated valid bowls survive a round trip, and any
// string that decodes re-encodes to a canonical code. The archetype check compares with the codes
// T08 computed independently for tests/contract/golden-archetypes.json.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Bowl, Pick, Portion, Sauce, Slot, Step } from "../../src/contracts/domain.ts";
import { ARCHETYPES, INGREDIENTS, SAUCE_COMPONENTS, componentById } from "../../src/data/index.ts";
import { decode, encode, isCanonical } from "../../src/lib/codec.ts";
import { validateBowl } from "../../src/lib/rules.ts";
import golden from "../contract/golden-archetypes.json";

const RUNS = 10_000;
const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const CHARS = B64URL.split("");

const idsFor = (step: Step): string[] =>
  INGREDIENTS.filter((i) => i.step === step).map((i) => i.id);
const slotIds = (slot: Slot): string[] =>
  SAUCE_COMPONENTS.filter((c) => c.slot === slot).map((c) => c.id);

const portion = fc.constantFrom<Portion>("light", "regular", "extra");
const picksOf = (ids: string[], min: number, max: number): fc.Arbitrary<Pick[]> =>
  fc
    .shuffledSubarray(ids, { minLength: min, maxLength: max })
    .chain((chosen) =>
      fc
        .array(portion, { minLength: chosen.length, maxLength: chosen.length })
        .map((ps) => chosen.map((id, i) => ({ id, portion: ps[i] ?? "regular" }))),
    );

const sauce: fc.Arbitrary<Sauce> = fc
  .tuple(
    fc.shuffledSubarray(slotIds("base"), { minLength: 1, maxLength: 1 }),
    fc.shuffledSubarray(slotIds("heat"), { minLength: 0, maxLength: 2 }),
    fc.shuffledSubarray(slotIds("acid"), { minLength: 0, maxLength: 2 }),
    fc.shuffledSubarray(slotIds("sweet"), { minLength: 0, maxLength: 1 }),
    fc.shuffledSubarray(slotIds("aromatic"), { minLength: 0, maxLength: 3 }),
  )
  .chain((parts) => fc.shuffledSubarray(parts.flat(), { minLength: parts.flat().length }));

const bowl: fc.Arbitrary<Bowl> = fc.record({
  base: picksOf(idsFor("base"), 1, 2),
  protein: picksOf(idsFor("protein"), 1, 2),
  veg: picksOf(idsFor("veg"), 0, 4),
  sauces: fc.array(sauce, { minLength: 1, maxLength: 2 }),
});

const codeOf = (id: string): number => componentById(id)?.code ?? -1;
const sortedSauces = (b: Bowl): Bowl => ({
  ...b,
  sauces: b.sauces.map((s) => [...s].sort((x, y) => codeOf(x) - codeOf(y))),
});

// Valid codes with one character replaced, inserted or removed, plus plain random base64url.
const codeLike: fc.Arbitrary<string> = fc.oneof(
  fc
    .tuple(bowl, fc.nat(), fc.constantFrom(...CHARS), fc.constantFrom("set", "insert", "drop"))
    .map(([b, at, ch, op]) => {
      const c = encode(b);
      const i = at % (c.length + 1);
      if (op === "insert") return c.slice(0, i) + ch + c.slice(i);
      if (op === "drop") return c.slice(0, i) + c.slice(i + 1);
      return c.slice(0, i) + ch + c.slice(i + 1);
    }),
  fc.string({ unit: fc.constantFrom(...CHARS), maxLength: 48 }),
);

describe("share codec on the archetypes", () => {
  it("encodes every archetype to its golden code", () => {
    const codes = new Map(golden.archetypes.map((g) => [g.slug, g.code]));
    expect(codes.size).toBe(ARCHETYPES.length);
    for (const a of ARCHETYPES) expect(encode(a.bowl), a.slug).toBe(codes.get(a.slug));
  });
});

describe("share codec properties", () => {
  it("round trips 10k generated valid bowls", () => {
    fc.assert(
      fc.property(bowl, (b) => {
        expect(validateBowl(b)).toEqual([]);
        const code = encode(b);
        expect(code.length).toBeLessThanOrEqual(43);
        expect(decode(code)).toEqual({ ok: true, bowl: sortedSauces(b) });
        expect(isCanonical(code)).toBe(true);
      }),
      { numRuns: RUNS },
    );
  });

  it("re-encodes anything that decodes to a canonical code, and never throws", () => {
    fc.assert(
      fc.property(codeLike, (c) => {
        const r = decode(c);
        if (!r.ok) {
          expect(isCanonical(c)).toBe(false);
          return;
        }
        const again = encode(r.bowl);
        expect(isCanonical(again)).toBe(true);
        expect(decode(again)).toEqual({ ok: true, bowl: sortedSauces(r.bowl) });
        expect(isCanonical(c)).toBe(again === c);
      }),
      { numRuns: RUNS },
    );
  });
});
