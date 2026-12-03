// Contract C4, rng.ts (T16). seedFrom is FNV-1a 32-bit (unsigned) over the code; mulberry32 is
// the standard generator. Both are pure, so the Worker and the browser get the same numbers.
import { describe, expect } from "vitest";
import * as R from "../../src/lib/rng.ts";
import { contractIt } from "./helpers.ts";

const take = (rand: () => number, n: number) => Array.from({ length: n }, () => rand());

describe("C4 seedFrom", () => {
  contractIt(R, "matches the FNV-1a 32-bit reference values", () => {
    expect(R.seedFrom("")).toBe(0x811c9dc5);
    expect(R.seedFrom("a")).toBe(0xe40c292c);
    expect(R.seedFrom("foobar")).toBe(0xbf9cf968);
  });

  contractIt(R, "returns an unsigned 32-bit integer that changes with the code", () => {
    const codes = ["ARAEQlMcSNH0WKjM4PUJIA", "ARAEQtMdRlIUWLjI6PUJHA", "AQ"];
    const seeds = codes.map((c) => R.seedFrom(c));
    for (const s of seeds) {
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThan(2 ** 32);
    }
    expect(new Set(seeds).size).toBe(codes.length);
  });

  contractIt(R, "is deterministic, and a salt gives a different seed", () => {
    const code = "ARAEQlMcSNH0WKjM4PUJIA";
    expect(R.seedFrom(code)).toBe(R.seedFrom(code));
    expect(R.seedFrom(code, "name")).toBe(R.seedFrom(code, "name"));
    expect(R.seedFrom(code, "name")).not.toBe(R.seedFrom(code));
    expect(R.seedFrom(code, "name")).not.toBe(R.seedFrom(code, "noun"));
  });
});

describe("C4 mulberry32", () => {
  contractIt(R, "matches the reference sequence", () => {
    expect(take(R.mulberry32(1), 3)).toEqual([
      0.6270739405881613, 0.002735721180215478, 0.5274470399599522,
    ]);
    expect(take(R.mulberry32(42), 2)).toEqual([0.6011037519201636, 0.44829055899754167]);
  });

  contractIt(R, "repeats for the same seed and differs for another", () => {
    expect(take(R.mulberry32(7), 5)).toEqual(take(R.mulberry32(7), 5));
    expect(take(R.mulberry32(7), 5)).not.toEqual(take(R.mulberry32(8), 5));
  });

  contractIt(R, "stays in [0, 1) and spreads across it", () => {
    const xs = take(R.mulberry32(R.seedFrom("spread")), 1000);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(xs.filter((x) => x < 0.5).length).toBeGreaterThan(400);
    expect(xs.filter((x) => x >= 0.5).length).toBeGreaterThan(400);
  });
});
