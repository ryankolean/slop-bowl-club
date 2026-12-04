// T36: the share, download and clipboard adapters (C10; spec, Sharing > Share actions; Empty,
// loading and error states). Fakes stand in for the browser APIs, so each branch is pinned.
import { describe, expect, it, vi } from "vitest";
import { createClipboard } from "../../src/platform/clipboard.ts";
import { createDownload } from "../../src/platform/download.ts";
import { createShare } from "../../src/platform/share.ts";

const abort = () => Object.assign(new Error("dismissed"), { name: "AbortError" });
const notAllowed = () => Object.assign(new Error("no activation"), { name: "NotAllowedError" });
const file = () => new File(["x"], "bowl.png", { type: "image/png" });
const clip = (ok: boolean) => ({ copyText: vi.fn(() => Promise.resolve(ok)) });

describe("share adapter", () => {
  it("can share files only where canShare accepts them", () => {
    const yes = { share: vi.fn(), canShare: vi.fn(() => true) };
    expect(createShare({ navigator: yes }).canShareFiles([file()])).toBe(true);
    expect(yes.canShare.mock.contexts[0]).toBe(yes);
    expect(createShare({ navigator: { share: vi.fn() } }).canShareFiles([file()])).toBe(false);
    expect(createShare({ navigator: { canShare: () => true } }).canShareFiles([file()])).toBe(false);
    expect(createShare({}).canShareFiles([file()])).toBe(false);
    const throwing = {
      share: vi.fn(),
      canShare: () => {
        throw new Error("bad");
      },
    };
    expect(createShare({ navigator: throwing }).canShareFiles([file()])).toBe(false);
  });

  it("shares files and reads a dismissed sheet as cancelled", async () => {
    const share = vi.fn(() => Promise.resolve());
    const files = [file()];
    const s = createShare({ navigator: { share } });
    expect(await s.shareFiles({ files, title: "T", text: "x" })).toBe("shared");
    expect(share).toHaveBeenCalledWith({ files, title: "T", text: "x" });
    share.mockRejectedValueOnce(abort());
    expect(await s.shareFiles({ files, title: "T", text: "x" })).toBe("cancelled");
    share.mockRejectedValueOnce(notAllowed());
    expect(await s.shareFiles({ files, title: "T", text: "x" })).toBe("failed");
    expect(await createShare({}).shareFiles({ files, title: "T", text: "x" })).toBe("failed");
  });

  it("shares a link with Web Share, or copies it where Web Share is missing", async () => {
    const share = vi.fn(() => Promise.resolve());
    const c = clip(true);
    const link = { title: "T", url: "https://x.test/s/abc" };
    expect(await createShare({ navigator: { share } }, c).shareLink(link)).toBe("shared");
    expect(share).toHaveBeenCalledWith(link);
    expect(c.copyText).not.toHaveBeenCalled();
    expect(await createShare({}, c).shareLink(link)).toBe("copied");
    expect(c.copyText).toHaveBeenCalledWith(link.url);
    expect(await createShare({}, clip(false)).shareLink(link)).toBe("failed");
  });

  it("does not copy after a dismissed share, but copies after a refused one", async () => {
    const c = clip(true);
    const link = { title: "T", url: "https://x.test/s/abc" };
    const dismissed = createShare({ navigator: { share: () => Promise.reject(abort()) } }, c);
    expect(await dismissed.shareLink(link)).toBe("cancelled");
    expect(c.copyText).not.toHaveBeenCalled();
    const refused = createShare({ navigator: { share: () => Promise.reject(notAllowed()) } }, c);
    expect(await refused.shareLink(link)).toBe("copied");
  });
});

describe("clipboard adapter", () => {
  it("writes with the Clipboard API", async () => {
    const clipboard = { writeText: vi.fn(() => Promise.resolve()) };
    expect(await createClipboard({ navigator: { clipboard } }).copyText("hi")).toBe(true);
    expect(clipboard.writeText).toHaveBeenCalledWith("hi");
    expect(clipboard.writeText.mock.contexts[0]).toBe(clipboard);
  });

  it("falls back to a selected textarea when the API is missing or denied", async () => {
    const exec = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", { value: exec, configurable: true });
    const denied = { writeText: () => Promise.reject(notAllowed()) };
    expect(await createClipboard({ navigator: { clipboard: denied }, document }).copyText("a")).toBe(
      true,
    );
    expect(await createClipboard({ document }).copyText("b")).toBe(true);
    expect(exec).toHaveBeenCalledWith("copy");
    expect(document.querySelector("textarea")).toBeNull();
    exec.mockReturnValue(false);
    expect(await createClipboard({ document }).copyText("c")).toBe(false);
    expect(await createClipboard({}).copyText("d")).toBe(false);
  });
});

describe("download adapter", () => {
  it("saves through an object URL and an anchor, then revokes the URL", async () => {
    vi.useFakeTimers();
    const urls = { createObjectURL: vi.fn(() => "blob:1"), revokeObjectURL: vi.fn() };
    const clicks: { href: string; download: string }[] = [];
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        clicks.push({ href: this.getAttribute("href") ?? "", download: this.download });
      });
    const blob = new Blob(["x"], { type: "image/png" });
    expect(await createDownload({ document, URL: urls }).save(blob, "bowl-story.png")).toBe(
      "saved",
    );
    expect(urls.createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicks).toEqual([{ href: "blob:1", download: "bowl-story.png" }]);
    expect(document.querySelector("a")).toBeNull();
    // Safari reads the Blob URL after the click returns, so it stays alive well past the next task.
    vi.advanceTimersByTime(1000);
    expect(urls.revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(urls.revokeObjectURL).toHaveBeenCalledWith("blob:1");
    click.mockRestore();
    vi.useRealTimers();
  });

  it("answers failed without a document or when the URL cannot be made", async () => {
    const blob = new Blob(["x"]);
    expect(await createDownload({}).save(blob, "a.png")).toBe("failed");
    const broken = {
      createObjectURL: () => {
        throw new Error("no");
      },
      revokeObjectURL: vi.fn(),
    };
    expect(await createDownload({ document, URL: broken }).save(blob, "a.png")).toBe("failed");
  });
});
