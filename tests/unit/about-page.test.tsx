// T42: the About page covers the spec's Operations checklist, and the removal form asks for no email.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../../src/App.tsx";
import credits from "../../src/art/credits.json";
import { ALLERGENS, STORAGE_KEYS } from "../../src/contracts/constants.ts";
import { About, REMOVAL_URL } from "../../src/pages/About.tsx";
import { RELOADED_KEY } from "../../src/platform/recovery.ts";

afterEach(() => {
  cleanup();
});

const section = (id: string): HTMLElement => screen.getByTestId(`about-section-${id}`);
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const EM_DASH = "—";

describe("about page", () => {
  it("has one section per Operations checklist item", () => {
    render(<About />);
    for (const id of [
      "stored",
      "turnstile",
      "cookies",
      "retention",
      "removal",
      "approximate",
      "legend",
      "credits",
    ]) {
      expect(section(id).querySelector("h3")?.textContent.length).toBeGreaterThan(0);
    }
  });

  it("lists every localStorage and sessionStorage key with what it holds", () => {
    render(<About />);
    const text = section("stored").textContent;
    const keys = [...Object.values(STORAGE_KEYS.local), ...Object.values(STORAGE_KEYS.session)];
    for (const key of keys) expect(text).toContain(key);
    expect(text).toMatch(/anonymous id/i);
    expect(text).toMatch(/HMAC/);
    expect(text).toMatch(/ratings/i);
    expect(text).toMatch(/published bowls/i);
    expect(text).toMatch(/preview images/i);
  });

  it("names the reload guard kept in this tab", () => {
    render(<About />);
    expect(section("stored").textContent).toContain(RELOADED_KEY);
  });

  it("explains Turnstile, no cookies and no accounts, and retention", () => {
    render(<About />);
    expect(section("turnstile").textContent).toMatch(/Turnstile/);
    const cookies = section("cookies").textContent;
    expect(cookies).toMatch(/no cookies/i);
    expect(cookies).toMatch(/no accounts/i);
    expect(cookies).toMatch(/browser storage/i);
    const retention = section("retention").textContent;
    expect(retention).toMatch(/until removed/i);
    expect(retention).toMatch(/48 hours/);
    expect(retention).toMatch(/daily/i);
  });

  it("sends removal requests to the GitHub issue form, with no email address anywhere", () => {
    const { container } = render(<About />);
    expect(REMOVAL_URL).toBe(
      "https://github.com/ryankolean/slop-bowl-club/issues/new?template=removal.yml",
    );
    const link = within(section("removal")).getByTestId("about-removal-link");
    expect(link.getAttribute("href")).toBe(REMOVAL_URL);
    expect(container.textContent).not.toMatch(EMAIL);
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it("says nutrition and allergen data are approximate", () => {
    render(<About />);
    const text = section("approximate").textContent;
    expect(text).toMatch(/nutrition/i);
    expect(text).toMatch(/allergen/i);
    expect(text).toMatch(/approximate/i);
  });

  it("shows the allergen legend inline: nine tags plus No major allergens", () => {
    render(<About />);
    const rows = [...section("legend").querySelectorAll<HTMLElement>("[data-legend-row]")];
    expect(rows.map((r) => r.dataset["legendRow"])).toEqual([...ALLERGENS, "none"]);
    for (const r of rows) expect(r.querySelector("[data-description]")?.textContent).toBeTruthy();
    expect(section("legend").querySelector('[role="dialog"]')).toBeNull();
  });

  it("credits every generated art entry and the sounds", () => {
    render(<About />);
    const lines = section("credits").querySelectorAll("[data-credit]");
    expect(lines).toHaveLength(credits.length);
    expect(section("credits").textContent).toMatch(/Web Audio/);
    // Any stock credit links to its Wikimedia page. Once every kit is generated there may be none.
    for (const stock of credits.filter((c) => c.source.startsWith("https://commons.wikimedia.org"))) {
      const linked = section("credits").querySelector<HTMLAnchorElement>(
        `[data-credit="${stock.id}"] a[href^="https://commons.wikimedia.org"]`,
      );
      expect(linked).not.toBeNull();
    }
  });

  it("uses no em dashes", () => {
    const { container } = render(<About />);
    expect(container.textContent).not.toContain(EM_DASH);
  });

  it("is what /about renders through the app, not the shell stub", async () => {
    render(<App initialPath="/about" />);
    expect(await screen.findByTestId("page-about")).toBeTruthy();
    expect(screen.getByTestId("about-section-removal")).toBeTruthy();
  });
});

describe("removal issue form", () => {
  // jsdom gives import.meta.url an http scheme, so resolve from the repo root vitest runs in.
  const yml = readFileSync(resolve(process.cwd(), ".github/ISSUE_TEMPLATE/removal.yml"), "utf8");

  it("is a GitHub issue form with a name, description, title and body", () => {
    expect(yml).toMatch(/^name: .+/m);
    expect(yml).toMatch(/^description: .+/m);
    expect(yml).toMatch(/^title: .+/m);
    expect(yml).toMatch(/^body:/m);
  });

  it("asks for the link to remove and never for an email", () => {
    expect(yml).toMatch(/id: link/);
    expect(yml).not.toMatch(/email/i);
    expect(yml).not.toMatch(EMAIL);
    expect(yml).not.toContain(EM_DASH);
  });
});
