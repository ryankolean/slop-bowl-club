import { expect, test } from "@playwright/test";

// T11a (SUMMIT-531): `data-fixture-ready` is what every spec and the visual harness wait on before
// reading the DOM. An app-harness fixture's page is a lazy chunk, so the flag must not turn true
// before that page has mounted. A MutationObserver installed before load records, in the same task
// as the flip, which of the fixture's test ids are already in the DOM: `page.evaluate` right after
// the flag sees exactly this.
const RECORD = (ids: string[]) => `
  window.__atReady = null;
  new MutationObserver((_, observer) => {
    const root = document.querySelector('[data-testid="fixture-root"]');
    if (!root || root.getAttribute("data-fixture-ready") !== "true") return;
    observer.disconnect();
    window.__atReady = ${JSON.stringify(ids)}.filter(
      (id) => root.querySelector('[data-testid="' + id + '"]') !== null,
    );
  }).observe(document, { subtree: true, childList: true, attributes: true });
`;

const CASES: { id: string; present: string[] }[] = [
  { id: "w18", present: ["page-build", "bowl", "bowl-svg"] },
  { id: "w11", present: ["page-my", "my-bowls"] },
];

for (const { id, present } of CASES) {
  test(`${id}: the page and its content are in the DOM when the fixture turns ready`, async ({
    page,
  }) => {
    await page.addInitScript(RECORD(present));
    await page.goto(`/dev/fixture/${id}`);
    await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
    expect(await page.evaluate<string[] | null>("window.__atReady")).toEqual(present);
  });
}
