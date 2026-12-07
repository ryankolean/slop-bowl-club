// T49: the Bayesian score behind Top (spec, Ranking): score = (C * m + sum) / (C + count).
import { describe, expect, it } from "vitest";
import { BAYES } from "../../src/contracts/constants.ts";
import { bayesScore } from "../../src/lib/score.ts";

describe("bayesScore", () => {
  it("is the prior when nobody has voted", () => {
    expect(bayesScore(0, 0)).toBe(BAYES.m);
  });

  it("follows the spec formula with m = 3.5 and C = 5", () => {
    expect(bayesScore(9, 2)).toBeCloseTo((5 * 3.5 + 9) / 7, 12);
    expect(bayesScore(12, 3)).toBeCloseTo(29.5 / 8, 12);
  });

  it("moves toward the voters' mean as votes pile up", () => {
    expect(bayesScore(5 * 10_000, 10_000)).toBeCloseTo(5, 2);
    expect(bayesScore(1 * 10_000, 10_000)).toBeCloseTo(1, 2);
    expect(bayesScore(5 * 10, 10)).toBeGreaterThan(bayesScore(5 * 2, 2));
  });

  it("keeps one 5-spoon vote below forty votes averaging 4.6", () => {
    expect(bayesScore(184, 40)).toBeGreaterThan(bayesScore(5, 1));
  });

  it("stays between 1 and 5 for any set of valid votes", () => {
    for (let count = 1; count <= 30; count++) {
      expect(bayesScore(count, count)).toBeGreaterThanOrEqual(1);
      expect(bayesScore(5 * count, count)).toBeLessThanOrEqual(5);
    }
  });
});
