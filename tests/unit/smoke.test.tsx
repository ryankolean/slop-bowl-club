import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../../src/App";

describe("App placeholder", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders the Slop Bowl Club heading", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    act(() => {
      root.render(<App />);
    });
    expect(host.querySelector("h1")?.textContent).toBe("Slop Bowl Club");
    act(() => {
      root.unmount();
    });
  });
});
