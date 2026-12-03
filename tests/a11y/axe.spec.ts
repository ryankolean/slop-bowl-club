import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loadFixtures, openFixture } from "../visual/harness.ts";

// Layer 6 (docs/factory/visual-checks.md): axe on every fixture, zero violations. Fixtures whose
// screen has not landed yet still run, since whatever they do render ships to users.
const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

for (const f of await loadFixtures()) {
  test(`${f.id} has no axe violations`, async ({ page }) => {
    await openFixture(page, f);
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    const summary = violations.map(
      (v) => `${v.id} (${v.impact ?? "?"}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
    );
    expect(summary).toEqual([]);
  });
}
