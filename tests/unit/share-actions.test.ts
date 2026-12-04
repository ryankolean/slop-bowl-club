// T36: the share matrix (spec: Sharing > Share actions, Image cards; Empty, loading and error
// states; W20 C and D). The platform adapters are spied on, the card renderer is a fake, and the
// toast store is read directly.
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { currentToast, clearToast } from "../../src/components/Toast/store.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import * as clipboard from "../../src/platform/clipboard.ts";
import { getPlatform } from "../../src/platform/index.ts";
import {
  COPY,
  copyLink,
  downloadCard,
  runShareAction,
  type ShareContext,
} from "../../src/share/actions.ts";
import { card, readyCard, setCardRenderer, warmCards } from "../../src/share/cards.ts";
import { cardFilename, shareUrl } from "../../src/share/links.ts";

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const CODE = encode(BOWL);
const DERIVED = deriveBowl(BOWL);
const png = (kind: string) => new Blob([kind], { type: "image/png" });

let render: Mock<(kind: string) => Promise<Blob>>;
let openSheet: Mock<() => void>;
let track: Mock<(name: string) => void>;

function ctx(over: Partial<ShareContext> = {}): ShareContext {
  return { code: CODE, bowl: BOWL, derived: DERIVED, openSheet, ...over };
}

const p = getPlatform();

beforeEach(() => {
  render = vi.fn((kind: string) => Promise.resolve(png(kind)));
  setCardRenderer(render);
  openSheet = vi.fn<() => void>();
  track = vi.fn<(name: string) => void>();
  vi.spyOn(p.analytics, "track").mockImplementation(track);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  setCardRenderer(null);
  clearToast();
});

describe("image cards", () => {
  it("renders the story then the square once, and holds them as Blobs", async () => {
    expect(readyCard(CODE, "story")).toBeNull();
    await warmCards(CODE, BOWL, DERIVED);
    expect(render.mock.calls.map((c) => c[0])).toEqual(["story", "square"]);
    expect(readyCard(CODE, "story")?.size).toBe(5);
    await card(CODE, BOWL, DERIVED, "square");
    expect(render).toHaveBeenCalledTimes(2);
  });

  it("stops warming an older bowl once a newer one is being shown", async () => {
    let release: () => void = () => undefined;
    render.mockImplementationOnce(
      () =>
        new Promise<Blob>((resolve) => {
          release = () => {
            resolve(new Blob(["old"]));
          };
        }),
    );
    const older = warmCards("older", BOWL, DERIVED);
    await warmCards(CODE, BOWL, DERIVED);
    release();
    await older;
    // The older bowl never rendered its square, and the current bowl's cards are still held.
    expect(render).toHaveBeenCalledTimes(3);
    expect(readyCard(CODE, "story")).not.toBeNull();
    expect(readyCard(CODE, "square")).not.toBeNull();
  });

  it("forgets a failed render so the next ask tries again", async () => {
    render.mockRejectedValueOnce(new Error("no canvas"));
    await warmCards(CODE, BOWL, DERIVED);
    expect(readyCard(CODE, "story")).toBeNull();
    expect(readyCard(CODE, "square")).not.toBeNull();
    await card(CODE, BOWL, DERIVED, "story");
    expect(readyCard(CODE, "story")).not.toBeNull();
  });

  it("names files after the bowl", () => {
    expect(cardFilename("The Gochujang Goblin", "story")).toBe("the-gochujang-goblin-story.png");
    expect(cardFilename("Crème Brûlée Situation!", "square")).toBe(
      "creme-brulee-situation-square.png",
    );
    expect(cardFilename("???", "story")).toBe("slop-bowl-story.png");
    expect(shareUrl("abc")).toMatch(/\/s\/abc$/);
  });
});

describe("Share image", () => {
  it("shares the story PNG with the name and link where files can be shared", async () => {
    await warmCards(CODE, BOWL, DERIVED);
    vi.spyOn(p.share, "canShareFiles").mockReturnValue(true);
    const shareFiles = vi.spyOn(p.share, "shareFiles").mockResolvedValue("shared");
    await runShareAction("image", ctx());
    const arg = shareFiles.mock.calls[0]?.[0];
    expect(arg?.files[0]?.type).toBe("image/png");
    expect(arg?.files[0]?.name).toBe(cardFilename(DERIVED.name, "story"));
    expect(arg?.title).toBe(DERIVED.name);
    expect(arg?.text).toBe(`${DERIVED.name} ${shareUrl(CODE)}`);
    expect(track).toHaveBeenCalledWith("share_image");
    expect(openSheet).not.toHaveBeenCalled();
  });

  it("opens the share sheet where files cannot be shared, or with the no-Web-Share flag", async () => {
    vi.spyOn(p.share, "canShareFiles").mockReturnValue(false);
    await runShareAction("image", ctx());
    expect(openSheet).toHaveBeenCalledTimes(1);
    vi.spyOn(p.share, "canShareFiles").mockReturnValue(true);
    const shareFiles = vi.spyOn(p.share, "shareFiles");
    await runShareAction("image", ctx({ noWebShare: true }));
    expect(openSheet).toHaveBeenCalledTimes(2);
    expect(shareFiles).not.toHaveBeenCalled();
  });

  it("waits for a card that is still rendering, then shares it", async () => {
    vi.spyOn(p.share, "canShareFiles").mockReturnValue(true);
    const shareFiles = vi.spyOn(p.share, "shareFiles").mockResolvedValue("shared");
    await runShareAction("image", ctx());
    expect(render).toHaveBeenCalledWith("story", BOWL, DERIVED);
    expect(shareFiles).toHaveBeenCalledTimes(1);
  });

  it("does nothing on cancel, opens the sheet when sharing fails, toasts when the card fails", async () => {
    vi.spyOn(p.share, "canShareFiles").mockReturnValue(true);
    const shareFiles = vi.spyOn(p.share, "shareFiles").mockResolvedValue("cancelled");
    await runShareAction("image", ctx());
    expect(openSheet).not.toHaveBeenCalled();
    expect(currentToast()).toBeNull();
    shareFiles.mockResolvedValue("failed");
    await runShareAction("image", ctx());
    expect(openSheet).toHaveBeenCalledTimes(1);
    setCardRenderer(() => Promise.reject(new Error("decode")));
    await runShareAction("image", ctx());
    expect(currentToast()?.text).toBe(COPY.imageFailed);
  });
});

describe("Share link", () => {
  it("uses the share adapter and toasts only when it copied", async () => {
    const shareLink = vi.spyOn(p.share, "shareLink").mockResolvedValue("shared");
    await runShareAction("link", ctx());
    expect(shareLink).toHaveBeenCalledWith({ title: DERIVED.name, url: shareUrl(CODE) });
    expect(currentToast()).toBeNull();
    expect(track).toHaveBeenCalledWith("share_link");
    shareLink.mockResolvedValue("copied");
    await runShareAction("link", ctx());
    expect(currentToast()?.text).toBe(COPY.linkCopied);
    clearToast();
    shareLink.mockResolvedValue("cancelled");
    await runShareAction("link", ctx());
    expect(currentToast()).toBeNull();
    shareLink.mockResolvedValue("failed");
    await runShareAction("link", ctx());
    expect(currentToast()?.text).toBe(COPY.copyFailed);
  });

  it("copies straight to the clipboard with the no-Web-Share flag and from Copy link", async () => {
    const copyText = vi.fn(() => Promise.resolve(true));
    vi.spyOn(clipboard, "getClipboard").mockReturnValue({ copyText });
    const shareLink = vi.spyOn(p.share, "shareLink");
    await runShareAction("link", ctx({ noWebShare: true }));
    expect(shareLink).not.toHaveBeenCalled();
    expect(copyText).toHaveBeenCalledWith(shareUrl(CODE));
    expect(currentToast()?.text).toBe(COPY.linkCopied);
    copyText.mockResolvedValue(false);
    expect(await copyLink(CODE)).toBe(false);
    expect(currentToast()?.text).toBe(COPY.copyFailed);
  });
});

describe("Download and Save video", () => {
  it("Download opens the sheet; its buttons save the square or the story", async () => {
    await runShareAction("download", ctx());
    expect(openSheet).toHaveBeenCalledTimes(1);
    const save = vi.spyOn(p.download, "save").mockResolvedValue("saved");
    await downloadCard(ctx(), "square");
    expect(save).toHaveBeenCalledWith(expect.any(Blob), cardFilename(DERIVED.name, "square"));
    expect(track).toHaveBeenCalledWith("image_saved");
    expect(currentToast()?.text).toBe(COPY.saved);
    save.mockResolvedValue("failed");
    await downloadCard(ctx(), "story");
    expect(currentToast()?.text).toBe(COPY.saveFailed);
  });

  it("Save video runs the export where it exists, else says it is not ready", async () => {
    await runShareAction("video", ctx());
    expect(currentToast()?.text).toBe(COPY.noVideo);
    const saveVideo = vi.fn();
    await runShareAction("video", ctx({ saveVideo }));
    expect(saveVideo).toHaveBeenCalledTimes(1);
  });
});
