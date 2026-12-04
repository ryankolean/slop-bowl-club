import { expect, type Page } from "@playwright/test";

// T30g: scrolling the card grid past 24 px collapses the bowl zone (F02, BuilderLayout's
// COLLAPSE_AT), which moves every card up. The collapse lands one scroll event and one React
// render after the scroll, so a click that scrolls its card into view can pass Playwright's
// stability check before the zone shrinks and then hit the spot the card just left. Strings in
// evaluate, since the e2e tsconfig has no DOM lib.
const ZONE_SETTLED = `(() => {
  const grid = document.querySelector('[data-testid="grid"]');
  const bowl = document.querySelector('[data-testid="bowl"]');
  if (!grid || !bowl) throw new Error("tapCard needs the builder's card grid and bowl zone");
  return (grid.scrollTop > 24) === (bowl.getAttribute("data-zone") === "scrolled");
})()`;

/** True once the bowl zone matches the grid's scroll: no collapse or expand is still on its way. */
export async function zoneSettled(page: Page): Promise<boolean> {
  return page.evaluate<boolean>(ZONE_SETTLED);
}

/**
 * Taps a card in the builder's grid the way a person does: scroll to it, let the bowl zone settle,
 * then tap. The card is centered first and must end fully in view with the zone settled, so the
 * tap itself never scrolls: a collapse that clamps the grid's scroll back under 24 px expands the
 * zone again and the loop runs once more.
 */
export async function tapCard(page: Page, id: string): Promise<void> {
  const testId = `card-${id}-body`;
  const body = page.getByTestId(testId);
  const center = `document.querySelector('[data-testid="${testId}"]')?.scrollIntoView({ block: "center" })`;
  await expect(async () => {
    await page.evaluate(center);
    expect(await zoneSettled(page), "the bowl zone settles").toBe(true);
    await expect(body).toBeInViewport({ ratio: 1, timeout: 1_000 });
    expect(await zoneSettled(page), "the bowl zone stays settled").toBe(true);
  }).toPass();
  await body.click();
}
