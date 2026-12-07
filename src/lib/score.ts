// Contract C4 (docs/factory/contracts.md), spec Ranking: a Bayesian average, so one 5-spoon vote
// does not beat forty 4.6 votes. worker/m2/ratings.ts keeps bowls.score equal to this in SQL.
import { BAYES } from "../contracts/constants.ts";

export function bayesScore(sum: number, count: number): number {
  return (BAYES.C * BAYES.m + sum) / (BAYES.C + count);
}
