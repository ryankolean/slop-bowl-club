// C9 routes and the spec's Navigation and history: each route maps to one page, links push
// history, Back re-renders, and a shared link gets the landing underneath it.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Link, RouterProvider, matchRoute, useRoute } from "../../src/router.ts";

function Where() {
  const r = useRoute();
  return (
    <p data-testid="where">
      {r.page} {r.path} {JSON.stringify(r.params)}
    </p>
  );
}

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
});

describe("matchRoute", () => {
  it.each([
    ["/", "landing", {}],
    ["/build", "build", {}],
    ["/build/", "build", {}],
    ["/s/abc123", "build", { code: "abc123" }],
    ["/bowls/green-goddess", "archetype", { slug: "green-goddess" }],
    ["/about", "about", {}],
    ["/my", "my", {}],
    ["/feed", "feed", {}],
    ["/b/42", "published", { id: "42" }],
  ])("maps %s to the %s page", (path, page, params) => {
    expect(matchRoute(path)).toMatchObject({ page, params });
  });

  it("falls back to the landing for unknown paths", () => {
    expect(matchRoute("/nope/at/all").page).toBe("landing");
  });

  it("does not let a param swallow a slash", () => {
    expect(matchRoute("/s/a/b").page).toBe("landing");
  });

  it("decodes params", () => {
    expect(matchRoute("/bowls/caf%C3%A9").params).toEqual({ slug: "café" });
  });
});

describe("RouterProvider in the browser", () => {
  it("reads the current location", () => {
    window.history.replaceState(null, "", "/my");
    render(
      <RouterProvider>
        <Where />
      </RouterProvider>,
    );
    expect(screen.getByTestId("where").textContent).toContain("my /my");
  });

  it("pushes a history entry when a link is clicked, and Back re-renders", () => {
    render(
      <RouterProvider>
        <Link to="/my">My bowls</Link>
        <Where />
      </RouterProvider>,
    );
    const before = window.history.length;
    fireEvent.click(screen.getByText("My bowls"));
    expect(window.location.pathname).toBe("/my");
    expect(window.history.length).toBe(before + 1);
    expect(screen.getByTestId("where").textContent).toContain("my /my");

    act(() => {
      window.history.replaceState(null, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByTestId("where").textContent).toContain("landing /");
  });

  it("leaves modified clicks to the browser", () => {
    render(
      <RouterProvider>
        <Link to="/my">My bowls</Link>
        <Where />
      </RouterProvider>,
    );
    fireEvent.click(screen.getByText("My bowls"), { metaKey: true });
    expect(screen.getByTestId("where").textContent).toContain("landing /");
  });

  it("puts the landing under a shared link, so Back from it goes home", () => {
    window.history.replaceState(null, "", "/s/abc");
    const before = window.history.length;
    render(
      <RouterProvider>
        <Where />
      </RouterProvider>,
    );
    expect(window.location.pathname).toBe("/s/abc");
    expect(window.history.length).toBe(before + 1);
    expect(screen.getByTestId("where").textContent).toContain("build /s/abc");
  });

  it("adds the landing entry only once across remounts", () => {
    window.history.replaceState(null, "", "/s/abc");
    const before = window.history.length;
    const first = render(
      <RouterProvider>
        <Where />
      </RouterProvider>,
    );
    first.unmount();
    render(
      <RouterProvider>
        <Where />
      </RouterProvider>,
    );
    expect(window.history.length).toBe(before + 1);
  });
});

describe("RouterProvider with an initial path", () => {
  it("routes in memory and never touches the address bar", () => {
    window.history.replaceState(null, "", "/dev/fixture/f01");
    const before = window.history.length;
    render(
      <RouterProvider initialPath="/build">
        <Link to="/my">My bowls</Link>
        <Where />
      </RouterProvider>,
    );
    expect(screen.getByTestId("where").textContent).toContain("build /build");
    fireEvent.click(screen.getByText("My bowls"));
    expect(screen.getByTestId("where").textContent).toContain("my /my");
    expect(window.location.pathname).toBe("/dev/fixture/f01");
    expect(window.history.length).toBe(before);
  });
});
