// T21c: a page that cannot load or cannot render never leaves an empty app behind.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { lazy, Suspense, type ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PageBoundary } from "../../src/components/SystemStates/index.ts";
import * as recovery from "../../src/platform/recovery.ts";
import { PageLoadError } from "../../src/platform/recovery.ts";

const reload = vi.spyOn(recovery, "reloadPage");
const answers = vi.spyOn(recovery, "siteAnswers");

vi.mock("../../src/platform/recovery.ts", { spy: true });

async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

function missingPage(): ComponentType {
  return lazy(() => Promise.reject(new PageLoadError(new TypeError("Failed to fetch"))));
}

function Fine() {
  return <p>Fine page</p>;
}

function Broken(): never {
  throw new Error("render bug");
}

function show(Page: ComponentType, path = "/about") {
  return (
    <PageBoundary path={path}>
      <Suspense fallback={null}>
        <Page />
      </Suspense>
    </PageBoundary>
  );
}

beforeEach(() => {
  sessionStorage.clear();
  reload.mockReset().mockImplementation(() => undefined);
  answers.mockReset().mockResolvedValue(true);
  // React logs every error a boundary catches; these are the point of the tests.
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
});

describe("PageBoundary", () => {
  it("reloads once, without flashing the error screen, when a page file is gone", async () => {
    render(show(missingPage()));
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("page-error")).toBeNull();
  });

  it("shows the error screen instead of a second reload", async () => {
    render(show(missingPage()));
    await settle();
    cleanup();
    render(show(missingPage()));
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("page-error")).toBeTruthy();
  });

  it("shows the error screen when the site does not answer, and keeps the reload for later", async () => {
    answers.mockResolvedValue(false);
    render(show(missingPage()));
    await settle();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByTestId("page-error")).toBeTruthy();
    expect(sessionStorage.getItem(recovery.RELOADED_KEY)).toBeNull();
  });

  it("does not reload a page the person has already left for", async () => {
    let answer: (yes: boolean) => void = () => undefined;
    answers.mockReturnValue(new Promise((r) => (answer = r)));
    const { rerender } = render(show(missingPage()));
    await settle();
    rerender(show(Fine, "/my"));
    answer(true);
    await settle();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText("Fine page")).toBeTruthy();
    expect(sessionStorage.getItem(recovery.RELOADED_KEY)).toBeNull();
  });

  it("still reloads for a second missing page tapped while the site is being asked", async () => {
    let answerFirst: (yes: boolean) => void = () => undefined;
    let answerSecond: (yes: boolean) => void = () => undefined;
    answers
      .mockReturnValueOnce(new Promise((r) => (answerFirst = r)))
      .mockReturnValueOnce(new Promise((r) => (answerSecond = r)));
    const { rerender } = render(show(missingPage()));
    await settle();
    rerender(show(missingPage(), "/my"));
    await settle();
    answerFirst(true);
    await settle();
    expect(reload).not.toHaveBeenCalled();
    answerSecond(true);
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("page-error")).toBeNull();
  });

  it.each([
    ["broken to broken", () => Broken, () => Broken],
    ["broken to missing", () => Broken, missingPage],
    ["missing to broken", missingPage, () => Broken],
    ["missing to missing", missingPage, missingPage],
  ])(
    "focuses the new title going straight from one failing page to another: %s",
    async (_, a, b) => {
      answers.mockResolvedValue(false);
      const { rerender } = render(show(a()));
      await settle();
      const first = screen.getByRole("heading", { level: 2 });
      screen.getByRole("button", { name: "Reload" }).focus();
      rerender(show(b(), "/my"));
      await settle();
      const second = screen.getByRole("heading", { level: 2 });
      expect(second).not.toBe(first);
      expect(document.activeElement).toBe(second);
    },
  );

  it("shows the error screen, with no reload, when a page fails to render", async () => {
    render(show(Broken));
    await settle();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByTestId("page-error")).toBeTruthy();
  });

  it("draws its bowl and button without any file that could be missing too", () => {
    render(show(Broken));
    const screenEl = screen.getByTestId("page-error");
    const bowl = screenEl.querySelector("svg");
    expect(bowl?.getAttribute("viewBox")).toBe("0 0 1000 1000");
    expect(bowl?.closest("[aria-hidden='true']")).not.toBeNull();
    expect(bowl?.querySelectorAll("path, ellipse")).toHaveLength(4);
    expect(screenEl.querySelector("image, img")).toBeNull();
    expect(screen.getByTestId("page-error-reload").classList.contains("frame-pill")).toBe(true);
  });

  it("clears the error screen when the person goes to another page", async () => {
    const { rerender } = render(show(Broken));
    rerender(show(Fine, "/my"));
    await settle();
    expect(screen.queryByTestId("page-error")).toBeNull();
    expect(screen.getByText("Fine page")).toBeTruthy();
  });

  it("focuses the title, which names the screen, and reloads from its button", async () => {
    render(show(Broken));
    await settle();
    const title = screen.getByRole("heading", { level: 2 });
    expect(document.activeElement).toBe(title);
    expect(screen.getByRole("region", { name: title.textContent })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
