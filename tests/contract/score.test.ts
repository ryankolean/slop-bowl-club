// Contract C4, score.ts (M2, T49). Spec: Ranking. score = (C * m + sum) / (C + count) with the
// C1 prior BAYES (m = 3.5, C = 5), so one 5-spoon vote does not beat forty 4.6 votes.
import { describe, expect } from "vitest";
import * as S from "../../src/lib/score.ts";
import { contractIt } from "./helpers.ts";

describe("C4 bayesScore", () => {
  contractIt(S, "is the prior m with no votes", () => {
    expect(S.bayesScore(0, 0)).toBe(3.5);
  });

  contractIt(S, "pulls a few votes toward the prior", () => {
    expect(S.bayesScore(5, 1)).toBeCloseTo(22.5 / 6, 12);
    expect(S.bayesScore(1, 1)).toBeCloseTo(18.5 / 6, 12);
  });

  contractIt(S, "ranks forty 4.6 votes above one 5-spoon vote", () => {
    const many = S.bayesScore(40 * 4.6, 40);
    expect(many).toBeCloseTo((17.5 + 184) / 45, 12);
    expect(many).toBeGreaterThan(S.bayesScore(5, 1));
  });
});
