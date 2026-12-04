import { beforeEach, describe, expect, it } from "vitest";
import type { SoundName } from "../../src/contracts/domain.ts";
import { createAudio, type AudioEnv } from "../../src/platform/audio.ts";
import { currentSilenceEnv, isSilenced, type SilenceEnv } from "../../src/platform/silence.ts";
import { createStorage } from "../../src/platform/storage.ts";

// T40a: no test run or dev session plays sound through the machine's speakers.

const WEBDRIVER: SilenceEnv = { navigator: { webdriver: true }, dev: false };
const DEV: SilenceEnv = { navigator: { webdriver: false }, dev: true };
const DEV_OPT_IN: SilenceEnv = { navigator: { webdriver: false }, dev: true, sound: "on" };
const PRODUCTION: SilenceEnv = { navigator: { webdriver: false }, dev: false };

const SOUNDS: SoundName[] = ["plop", "thud", "rustle", "squelch", "drizzle", "pop", "stamp"];

function countingEnv() {
  const log = { constructed: 0, started: 0 };
  const node = () => ({ connect: (n: unknown) => n });
  const param = () => ({
    value: 0,
    setValueAtTime() {
      return this;
    },
    exponentialRampToValueAtTime() {
      return this;
    },
  });
  const source = () => ({
    ...node(),
    start() {
      log.started++;
    },
    stop: () => undefined,
  });
  class FakeContext {
    state = "suspended";
    currentTime = 0;
    sampleRate = 44100;
    destination = node();
    constructor() {
      log.constructed++;
    }
    resume() {
      this.state = "running";
      return Promise.resolve();
    }
    createGain = () => ({ ...node(), gain: param() });
    createOscillator = () => ({ ...source(), type: "sine", frequency: param() });
    createBiquadFilter = () => ({ ...node(), type: "lowpass", frequency: param(), Q: param() });
    createBuffer = (_c: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    };
    createBufferSource = () => ({ ...source(), buffer: null as unknown });
  }
  const ctor = FakeContext as unknown as typeof AudioContext;
  const env: AudioEnv = { AudioContext: ctor, webkitAudioContext: ctor, navigator: {} };
  return { env, log };
}

describe("isSilenced", () => {
  it("silences every browser under automation (navigator.webdriver)", () => {
    expect(isSilenced(WEBDRIVER)).toBe(true);
    expect(isSilenced({ ...WEBDRIVER, dev: true, sound: "on" })).toBe(true);
  });

  it("silences a dev build", () => {
    expect(isSilenced(DEV)).toBe(true);
    expect(isSilenced({ ...DEV, sound: "off" })).toBe(true);
  });

  it("lets a dev build opt in with VITE_SBC_SOUND=on", () => {
    expect(isSilenced(DEV_OPT_IN)).toBe(false);
  });

  it("leaves production alone", () => {
    expect(isSilenced(PRODUCTION)).toBe(false);
    expect(isSilenced({})).toBe(false);
  });

  it("reads Vite's dev flag by default, so this vitest run is silenced", () => {
    expect(currentSilenceEnv().dev).toBe(true);
    expect(isSilenced()).toBe(true);
  });
});

describe("audio adapter silence gate", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  for (const [name, silence] of [
    ["webdriver", WEBDRIVER],
    ["dev", DEV],
  ] as const) {
    it(`creates no AudioContext and plays nothing when silenced (${name})`, async () => {
      const { env, log } = countingEnv();
      const audio = createAudio(createStorage(), env, silence);
      await audio.unlock();
      for (const s of SOUNDS) audio.play(s);
      expect(log.constructed).toBe(0);
      expect(log.started).toBe(0);
    });
  }

  it("is silenced by default in this vitest run (a dev build)", async () => {
    const { env, log } = countingEnv();
    const audio = createAudio(createStorage(), env);
    await audio.unlock();
    audio.play("plop");
    expect(log.constructed).toBe(0);
  });

  for (const [name, silence] of [
    ["dev with opt-in", DEV_OPT_IN],
    ["production", PRODUCTION],
  ] as const) {
    it(`plays after unlock when not silenced (${name})`, async () => {
      const { env, log } = countingEnv();
      const audio = createAudio(createStorage(), env, silence);
      await audio.unlock();
      audio.play("plop");
      expect(log.constructed).toBe(1);
      expect(log.started).toBeGreaterThan(0);
    });
  }

  it("keeps muted() and setMuted() unchanged when silenced, so the header toggle looks the same", () => {
    const storage = createStorage();
    const audio = createAudio(storage, {}, WEBDRIVER);
    expect(audio.muted()).toBe(false);
    audio.setMuted(true);
    expect(audio.muted()).toBe(true);
    expect(createAudio(storage, {}, WEBDRIVER).muted()).toBe(true);
    audio.setMuted(false);
    expect(createAudio(storage, {}, DEV).muted()).toBe(false);
  });
});
