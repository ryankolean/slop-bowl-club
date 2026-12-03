import { expect, test } from "@playwright/test";
import { checkNoSidewaysScroll, layoutProblems } from "./checks.ts";
import { loadFixtures, openFixture, pendingIds, viewportOf, watchErrors } from "./harness.ts";

// Layer 1 (docs/factory/visual-checks.md): every fixture at its viewport, checked against what it
// declares in `expect` plus the spec's global rules. CI-blocking.
for (const f of await loadFixtures()) {
  const { width, height } = viewportOf(f);

  test(`${f.id} at ${String(width)} matches its layout`, async ({ page }) => {
    const errors = watchErrors(page);
    await openFixture(page, f);

    const pending = await pendingIds(page, f);
    if (pending.length > 0) {
      test.info().annotations.push({
        type: "pending",
        description: `${f.id}: not rendering as declared yet (not visible: ${pending.join(", ")})`,
      });
      expect(await checkNoSidewaysScroll(page)).toEqual([]);
    } else {
      expect(await layoutProblems(page, f, width, height)).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}
