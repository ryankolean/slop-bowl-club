import { beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEYS } from "../../src/contracts/constants.ts";
import type { SoundName } from "../../src/contracts/domain.ts";
import { createAudio, type AudioEnv } from "../../src/platform/audio.ts";
import type { SilenceEnv } from "../../src/platform/silence.ts";
import { createStorage } from "../../src/platform/storage.ts";

// Vitest is a dev build, which the T40a gate silences. These cases exercise real playback paths, so
// they run as production would (tests/unit/silence.test.ts covers the gate itself).
const PRODUCTION: SilenceEnv = { navigator: { webdriver: false }, dev: false };

const SOUNDS: SoundName[] = [
  "plop",
  "thud",
  "rustle",
  "squelch",
  "drizzle",
  "pop",
  "stamp",
  "slam",
  "error",
];

function param() {
  return {
    value: 0,
    setValueAtTime() {
      return this;
    },
    linearRampToValueAtTime() {
      return this;
    },
    exponentialRampToValueAtTime() {
      return this;
    },
  };
}

interface FakeOptions {
  failConstruct?: boolean;
  failResume?: boolean;
}

function fakeEnv(opts: FakeOptions = {}) {
  const log = { constructed: 0, resumed: 0, started: 0 };
  function node() {
    return { connect: (n: unknown) => n };
  }
  function source() {
    return {
      ...node(),
      start() {
        log.started++;
      },
      stop() {
        return undefined;
      },
    };
  }
  class FakeContext {
    state: "suspended" | "running" = "suspended";
    currentTime = 0;
    sampleRate = 44100;
    destination = node();
    constructor() {
      if (opts.failConstruct) throw new Error("no audio device");
      log.constructed++;
    }
    resume() {
      if (opts.failResume) return Promise.reject(new Error("not allowed"));
      log.resumed++;
      this.state = "running";
      return Promise.resolve();
    }
    createGain() {
      return { ...node(), gain: param() };
    }
    createOscillator() {
      return { ...source(), type: "sine", frequency: param() };
    }
    createBiquadFilter() {
      return { ...node(), type: "lowpass", frequency: param(), Q: param() };
    }
    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }
    createBufferSource() {
      return { ...source(), buffer: null as unknown };
    }
  }
  const session = { type: "auto" };
  const ctor = FakeContext as unknown as typeof AudioContext;
  const env: AudioEnv = { AudioContext: ctor, navigator: { audioSession: session } };
  return { env, ctor, log, session };
}

describe("audio adapter", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("creates no audio context and plays nothing before the first gesture unlocks it", () => {
    const { env, log } = fakeEnv();
    const audio = createAudio(createStorage(), env, PRODUCTION);
    for (const s of SOUNDS) audio.play(s);
    expect(log.constructed).toBe(0);
    expect(log.started).toBe(0);
  });

  it("starts and resumes one context on unlock, then plays every sound", async () => {
    const { env, log } = fakeEnv();
    const audio = createAudio(createStorage(), env, PRODUCTION);
    await audio.unlock();
    await audio.unlock();
    expect(log.constructed).toBe(1);
    for (const s of SOUNDS) {
      const before = log.started;
      audio.play(s);
      expect(log.started, s).toBeGreaterThan(before);
    }
  });

  it("asks for an ambient audio session so the user's music keeps playing", async () => {
    const { env, session } = fakeEnv();
    const audio = createAudio(createStorage(), env, PRODUCTION);
    expect(session.type).toBe("auto");
    await audio.unlock();
    expect(session.type).toBe("ambient");
  });

  it("works where there is no audio session API", async () => {
    const { env, log } = fakeEnv();
    const audio = createAudio(createStorage(), { ...env, navigator: {} }, PRODUCTION);
    await audio.unlock();
    expect(log.constructed).toBe(1);
  });

  it("falls back to webkitAudioContext", async () => {
    const { ctor, log } = fakeEnv();
    const audio = createAudio(
      createStorage(),
      {
        webkitAudioContext: ctor,
        navigator: {},
      },
      PRODUCTION,
    );
    await audio.unlock();
    expect(log.constructed).toBe(1);
  });

  it("stays silent and never throws without Web Audio or when the context fails", async () => {
    for (const env of [
      {},
      fakeEnv({ failConstruct: true }).env,
      fakeEnv({ failResume: true }).env,
    ]) {
      const audio = createAudio(createStorage(), env, PRODUCTION);
      await expect(audio.unlock()).resolves.toBeUndefined();
      expect(() => {
        for (const s of SOUNDS) audio.play(s);
      }).not.toThrow();
    }
  });

  it("plays nothing while muted", async () => {
    const { env, log } = fakeEnv();
    const audio = createAudio(createStorage(), env, PRODUCTION);
    await audio.unlock();
    audio.setMuted(true);
    audio.play("plop");
    expect(log.started).toBe(0);
    audio.setMuted(false);
    audio.play("plop");
    expect(log.started).toBeGreaterThan(0);
  });

  it("is on by default and persists mute in sbc:v1:sound across adapters", () => {
    const storage = createStorage();
    const first = createAudio(storage, {});
    expect(first.muted()).toBe(false);
    first.setMuted(true);
    expect(storage.get("local", STORAGE_KEYS.local.sound)).toBe(false);
    expect(createAudio(storage, {}).muted()).toBe(true);
    first.setMuted(false);
    expect(storage.get("local", STORAGE_KEYS.local.sound)).toBe(true);
    expect(createAudio(storage, {}).muted()).toBe(false);
  });

  it("keeps mute after a reload through the localStorage-backed storage adapter", () => {
    createAudio(createStorage(), {}).setMuted(true);
    expect(localStorage.getItem(STORAGE_KEYS.local.sound)).toBe("false");
    // A reload builds a fresh platform: new storage, new audio adapter.
    expect(createAudio(createStorage(), {}).muted()).toBe(true);
  });
});
