// T36: the share sheet (spec: Sharing > Share actions; W20 C). The link, Copy link, the square and
// story downloads, and Save video only when the caller offers it.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareSheet } from "../../src/components/ShareSheet/index.ts";
import { clearToast, currentToast } from "../../src/components/Toast/store.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import * as clipboard from "../../src/platform/clipboard.ts";
import { getPlatform } from "../../src/platform/index.ts";
import { COPY } from "../../src/share/actions.ts";
import { setCardRenderer } from "../../src/share/cards.ts";
import { cardFilename, shareUrl } from "../../src/share/links.ts";

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const CODE = encode(BOWL);
const DERIVED = deriveBowl(BOWL);

function mount(extra: { onSaveVideo?: () => void } = {}) {
  const onClose = vi.fn();
  render(
    <ShareSheet open code={CODE} bowl={BOWL} derived={DERIVED} onClose={onClose} {...extra} />,
  );
  return onClose;
}

beforeEach(() => {
  setCardRenderer((kind) => Promise.resolve(new Blob([kind], { type: "image/png" })));
  vi.spyOn(getPlatform().history, "push").mockImplementation(() => undefined);
  vi.spyOn(getPlatform().history, "pop").mockImplementation(() => undefined);
  vi.spyOn(getPlatform().analytics, "track").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  setCardRenderer(null);
  clearToast();
});

describe("ShareSheet", () => {
  it("shows the link, Copy link as the primary, and the two downloads", () => {
    mount();
    expect(screen.getByRole("dialog", { name: "Share your bowl" })).toBeTruthy();
    expect(screen.getByTestId<HTMLInputElement>("share-sheet-link").value).toBe(shareUrl(CODE));
    expect(screen.getByTestId("share-sheet-copy").dataset["primary"]).toBe("true");
    expect(screen.getByRole("button", { name: "Download square image" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download story image" })).toBeTruthy();
    expect(screen.queryByTestId("share-sheet-video")).toBeNull();
  });

  it("copies the link through the clipboard adapter and says so", async () => {
    const copyText = vi.fn(() => Promise.resolve(true));
    vi.spyOn(clipboard, "getClipboard").mockReturnValue({ copyText });
    mount();
    await act(async () => {
      fireEvent.click(screen.getByTestId("share-sheet-copy"));
      await Promise.resolve();
    });
    expect(copyText).toHaveBeenCalledWith(shareUrl(CODE));
    expect(currentToast()?.text).toBe(COPY.linkCopied);
  });

  it("downloads the square and the story", async () => {
    const save = vi.spyOn(getPlatform().download, "save").mockResolvedValue("saved");
    mount();
    await act(async () => {
      fireEvent.click(screen.getByTestId("share-sheet-square"));
      fireEvent.click(screen.getByTestId("share-sheet-story"));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(save.mock.calls.map((c) => c[1])).toEqual([
      cardFilename(DERIVED.name, "square"),
      cardFilename(DERIVED.name, "story"),
    ]);
  });

  it("offers Save video only when the caller can export one, and closes from Close", () => {
    const onSaveVideo = vi.fn();
    const onClose = mount({ onSaveVideo });
    fireEvent.click(screen.getByTestId("share-sheet-video"));
    expect(onSaveVideo).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId("share-sheet-close"));
    expect(onClose).toHaveBeenCalled();
  });
});
