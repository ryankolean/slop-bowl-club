// @vitest-environment node
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

describe("ESLint import boundaries", () => {
  it("rejects react imported from a src/lib path", async () => {
    const eslint = new ESLint({ ignore: false });
    const [result] = await eslint.lintFiles(["tests/lint/src/lib/boundary.fixture.ts"]);
    const ruleIds = result?.messages.map((m) => m.ruleId) ?? [];
    expect(ruleIds).toContain("no-restricted-imports");
    expect(result?.errorCount).toBeGreaterThan(0);
  }, 60_000);
});
