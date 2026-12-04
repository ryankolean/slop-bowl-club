// The shared-link replay on the Build page's Reveal (spec, Sharing: "Opening a link plays the
// replay, then shows the Reveal"). Marking the replay as played must not cut it short.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useCallback, useState, type ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { RevealView } from "../../src/pages/build/RevealView.tsx";

const timeline = { progress: vi.fn(), kill: vi.fn() };

vi.mock("../../src/motion/registry.ts", () => ({
  masterReplay: vi.fn(() => timeline),
}));

vi.mock("../../src/components/Reveal/index.ts", () => ({
  Reveal: () => (
    <div data-testid="bowl-stage">
      <svg />
    </div>
  ),
}));

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};

// The Build page flips `replay` off as soon as the replay starts, so it plays once per code.
function Page() {
  const [replay, setReplay] = useState(true);
  const onReplayed = useCallback(() => {
    setReplay(false);
  }, []);
  const props = { bowl: BOWL } as unknown as ComponentProps<typeof RevealView>;
  return <RevealView {...props} replay={replay} onReplayed={onReplayed} />;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Build reveal replay", () => {
  it("keeps the replay running after it is marked as played", async () => {
    const { masterReplay } = await import("../../src/motion/registry.ts");
    render(<Page />);
    expect(masterReplay).toHaveBeenCalledTimes(1);
    expect(timeline.kill).not.toHaveBeenCalled();
    expect(timeline.progress).not.toHaveBeenCalled();
  });

  it("finishes the replay on a tap", () => {
    render(<Page />);
    fireEvent.pointerDown(screen.getByTestId("bowl-stage"));
    expect(timeline.progress).toHaveBeenCalledWith(1);
  });

  it("finishes and stops the replay when the Reveal unmounts", () => {
    const { unmount } = render(<Page />);
    act(() => {
      unmount();
    });
    expect(timeline.progress).toHaveBeenCalledWith(1);
    expect(timeline.kill).toHaveBeenCalledTimes(1);
  });
});
