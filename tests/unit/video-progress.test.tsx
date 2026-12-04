// T45: the export session and its progress ring (spec: Video export; Empty, loading and error
// states). The encoder is faked: these pin cancel, the fresh-tap share, the download path and the
// Save image / Retry failure, none of which needs real WebCodecs.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VideoProgress } from "../../src/components/VideoProgress";
import { clearToast, currentToast } from "../../src/components/Toast/store.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { getPlatform } from "../../src/platform/index.ts";

type Opts = { onProgress(p: number): void; signal: AbortSignal };
const fake = vi.hoisted(() => ({
  run: null as null | ((opts: Opts) => Promise<Blob>),
}));
vi.mock("../../src/share/video/index.ts", () => ({
  canExportVideo: () => true,
  useCanExportVideo: () => true,
  exportVideo: (_bowl: unknown, opts: Opts) =>
    fake.run ? fake.run(opts) : Promise.reject(new Error("no fake")),
}));
const card = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("../../src/share/actions.ts", () => ({ downloadCard: card }));

const { cancelVideo, startVideo, videoState } = await import("../../src/share/video/session.ts");

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const JOB = { code: encode(BOWL), bowl: BOWL, derived: deriveBowl(BOWL) };
const MP4 = new Blob([new Uint8Array(64)], { type: "video/mp4" });

let root: Root | null = null;
let host: HTMLElement;

/** An export that reports progress, then waits until the test resolves or rejects it. */
function pending() {
  let resolve: (b: Blob) => void = () => undefined;
  let reject: (e: unknown) => void = () => undefined;
  let opts: Opts | null = null;
  fake.run = (o) => {
    opts = o;
    o.onProgress(0.4);
    return new Promise<Blob>((res, rej) => {
      resolve = res;
      reject = rej;
      o.signal.addEventListener("abort", () => {
        rej(new DOMException("cancelled", "AbortError"));
      });
    });
  };
  return {
    resolve: (b: Blob) => {
      resolve(b);
    },
    reject: (e: unknown) => {
      reject(e);
    },
    opts: () => opts,
  };
}

const q = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("video progress", () => {
  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => {
      root?.render(<VideoProgress />);
    });
    clearToast();
    card.mockClear();
  });

  afterEach(() => {
    act(() => {
      cancelVideo();
      root?.unmount();
    });
    root = null;
    fake.run = null;
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("shows nothing until an export starts", () => {
    expect(q("video-progress")).toBeNull();
  });

  it("shows a ring with the progress and a focused Cancel while encoding", async () => {
    pending();
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    expect(q("video-progress")?.dataset["state"]).toBe("encoding");
    expect(q("video-progress-ring")?.getAttribute("aria-valuenow")).toBe("40");
    expect(q("video-progress-value")?.textContent).toBe("40%");
    expect(document.activeElement).toBe(q("video-progress-cancel"));
  });

  it("cancels: aborts the encoder, closes the ring and saves nothing", async () => {
    const run = pending();
    const save = vi.spyOn(getPlatform().download, "save");
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    act(() => {
      q("video-progress-cancel")?.click();
    });
    await flush();
    expect(run.opts()?.signal.aborted).toBe(true);
    expect(q("video-progress")).toBeNull();
    expect(videoState().kind).toBe("idle");
    expect(save).not.toHaveBeenCalled();
  });

  it("Esc inside the panel cancels too, Esc elsewhere does not", async () => {
    const run = pending();
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    act(() => {
      q("video-progress-cancel")?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    await flush();
    expect(run.opts()?.signal.aborted).toBe(true);
    expect(q("video-progress")).toBeNull();

    const again = pending();
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await flush();
    expect(again.opts()?.signal.aborted).toBe(false);
    expect(q("video-progress")?.dataset["state"]).toBe("encoding");
  });

  it("does not pull focus back when the export ends while someone is busy elsewhere", async () => {
    const run = pending();
    vi.spyOn(getPlatform().share, "canShareFiles").mockReturnValue(true);
    const elsewhere = document.createElement("button");
    document.body.append(elsewhere);
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    elsewhere.focus();
    run.resolve(MP4);
    await flush();
    expect(q("video-progress")?.dataset["state"]).toBe("ready");
    expect(document.activeElement).toBe(elsewhere);
  });

  it("a second tap on Share video while the share sheet is open does nothing", async () => {
    const run = pending();
    vi.spyOn(getPlatform().share, "canShareFiles").mockReturnValue(true);
    let close: (r: "shared") => void = () => undefined;
    const shareFiles = vi.spyOn(getPlatform().share, "shareFiles").mockImplementation(
      () =>
        new Promise((r) => {
          close = r;
        }),
    );
    const save = vi.spyOn(getPlatform().download, "save");
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    run.resolve(MP4);
    await flush();
    act(() => {
      q("video-progress-share")?.click();
      q("video-progress-share")?.click();
    });
    await flush();
    expect(shareFiles).toHaveBeenCalledOnce();
    act(() => {
      close("shared");
    });
    await flush();
    expect(save).not.toHaveBeenCalled();
    expect(q("video-progress")).toBeNull();
  });

  it("downloads where files cannot be shared, and says so", async () => {
    const run = pending();
    vi.spyOn(getPlatform().share, "canShareFiles").mockReturnValue(false);
    const save = vi.spyOn(getPlatform().download, "save").mockResolvedValue("saved");
    const track = vi.spyOn(getPlatform().analytics, "track");
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    run.resolve(MP4);
    await flush();
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]?.[1]).toMatch(/\.mp4$/);
    expect(track).toHaveBeenCalledWith("video_saved");
    expect(currentToast()?.text).toBe("Video saved");
    expect(q("video-progress")).toBeNull();
  });

  it("where files can be shared, waits for a fresh tap on Share video, then shares the MP4", async () => {
    const run = pending();
    vi.spyOn(getPlatform().share, "canShareFiles").mockReturnValue(true);
    const shareFiles = vi.spyOn(getPlatform().share, "shareFiles").mockResolvedValue("shared");
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    run.resolve(MP4);
    await flush();
    expect(shareFiles).not.toHaveBeenCalled();
    expect(q("video-progress")?.dataset["state"]).toBe("ready");
    expect(document.activeElement).toBe(q("video-progress-share"));
    act(() => {
      q("video-progress-share")?.click();
    });
    await flush();
    const files = shareFiles.mock.calls[0]?.[0].files ?? [];
    expect(files[0]?.type).toBe("video/mp4");
    expect(files[0]?.name).toMatch(/\.mp4$/);
    expect(q("video-progress")).toBeNull();
  });

  it("on failure offers Save image and Retry, and downloads nothing unasked", async () => {
    const run = pending();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const save = vi.spyOn(getPlatform().download, "save");
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    run.reject(new Error("encoder died"));
    await flush();
    expect(q("video-progress")?.dataset["state"]).toBe("failed");
    expect(document.activeElement).toBe(q("video-progress-save-image"));
    expect(save).not.toHaveBeenCalled();
    expect(card).not.toHaveBeenCalled();

    pending();
    act(() => {
      q("video-progress-retry")?.click();
    });
    await flush();
    expect(q("video-progress")?.dataset["state"]).toBe("encoding");
  });

  it("Save image after a failure downloads the story card instead", async () => {
    const run = pending();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    act(() => {
      void startVideo(JOB);
    });
    await flush();
    run.reject(new Error("encoder died"));
    await flush();
    act(() => {
      q("video-progress-save-image")?.click();
    });
    expect(card).toHaveBeenCalledWith(JOB, "story");
    expect(q("video-progress")).toBeNull();
  });

  it("ignores a second tap while one export runs", async () => {
    pending();
    const runs = vi.fn();
    const first = fake.run;
    fake.run = (o) => {
      runs();
      return first ? first(o) : Promise.reject(new Error("no fake"));
    };
    act(() => {
      void startVideo(JOB);
      void startVideo(JOB);
    });
    await flush();
    expect(runs).toHaveBeenCalledOnce();
  });
});
