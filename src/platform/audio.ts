// Contract C10 audio (T40). Every sound is synthesized here with the Web Audio API, so there are
// no asset files to load or license. No AudioContext exists before unlock(), which the app calls
// from a user gesture (src/audio/unlock.ts), so audio starts only after the first gesture.
import { STORAGE_KEYS } from "../contracts/constants.ts";
import type { SoundName } from "../contracts/domain.ts";
import { currentSilenceEnv, isSilenced, type SilenceEnv } from "./silence.ts";
import { createStorage } from "./storage.ts";
import type { AudioAdapter, StorageAdapter } from "./types.ts";

export interface AudioEnv {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
  // audioSession is not in lib.dom yet (Safari 16.4+ ships it).
  navigator?: Partial<Navigator> & { audioSession?: { type: string } };
}

interface Tone {
  wave: OscillatorType;
  from: number;
  to: number;
  dur: number;
  gain: number;
  at?: number;
}

interface Noise {
  filter: BiquadFilterType;
  freq: number;
  q?: number;
  dur: number;
  gain: number;
  at?: number;
}

type Voice = ({ kind: "tone" } & Tone) | ({ kind: "noise" } & Noise);

const tone = (t: Tone): Voice => ({ kind: "tone", ...t });
const noise = (n: Noise): Voice => ({ kind: "noise", ...n });

// Short, soft and food-ish. Durations stay under the 600 ms signature-beat budget.
const RECIPES: Record<SoundName, Voice[]> = {
  plop: [tone({ wave: "sine", from: 620, to: 180, dur: 0.09, gain: 0.35 })],
  thud: [
    tone({ wave: "sine", from: 150, to: 55, dur: 0.16, gain: 0.5 }),
    noise({ filter: "lowpass", freq: 400, dur: 0.05, gain: 0.2 }),
  ],
  rustle: [noise({ filter: "bandpass", freq: 3200, q: 0.8, dur: 0.18, gain: 0.22 })],
  squelch: [
    tone({ wave: "triangle", from: 320, to: 110, dur: 0.14, gain: 0.25 }),
    noise({ filter: "lowpass", freq: 900, dur: 0.12, gain: 0.18 }),
  ],
  drizzle: [0, 0.06, 0.12].map((at) =>
    noise({ filter: "highpass", freq: 4000, dur: 0.05, gain: 0.15, at }),
  ),
  pop: [tone({ wave: "sine", from: 420, to: 920, dur: 0.07, gain: 0.3 })],
  stamp: [
    tone({ wave: "square", from: 180, to: 90, dur: 0.08, gain: 0.12 }),
    noise({ filter: "lowpass", freq: 1200, dur: 0.06, gain: 0.25 }),
  ],
  slam: [
    tone({ wave: "sine", from: 95, to: 40, dur: 0.3, gain: 0.55 }),
    noise({ filter: "lowpass", freq: 600, dur: 0.2, gain: 0.3 }),
  ],
  error: [0, 0.12].map((at) =>
    tone({ wave: "square", from: 220, to: 200, dur: 0.08, gain: 0.1, at }),
  ),
};

const MASTER_GAIN = 0.6;
// Exponential ramps cannot reach 0.
const SILENT = 0.0001;

export function createAudio(
  storage: StorageAdapter = createStorage(),
  env: AudioEnv = globalThis,
  silence: SilenceEnv = currentSilenceEnv(env.navigator),
): AudioAdapter {
  // Under automation or in a dev build no AudioContext is ever created (T40a), so nothing can reach
  // the speakers. The user's mute setting is separate and keeps working as before.
  const silenced = isSilenced(silence);
  // sbc:v1:sound is true when sound and haptics are on; missing means on (spec, Sound).
  let muted = storage.get<boolean>("local", STORAGE_KEYS.local.sound) === false;
  let ctx: AudioContext | undefined;
  let master: GainNode | undefined;
  let noiseBuffer: AudioBuffer | undefined;

  function envelope(c: AudioContext, start: number, dur: number, peak: number): GainNode {
    const g = c.createGain();
    g.gain.setValueAtTime(SILENT, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.005);
    g.gain.exponentialRampToValueAtTime(SILENT, start + dur);
    return g;
  }

  function voice(c: AudioContext, out: AudioNode, v: Voice) {
    const start = c.currentTime + (v.at ?? 0);
    const g = envelope(c, start, v.dur, v.gain);
    g.connect(out);
    if (v.kind === "tone") {
      const osc = c.createOscillator();
      osc.type = v.wave;
      osc.frequency.setValueAtTime(v.from, start);
      osc.frequency.exponentialRampToValueAtTime(v.to, start + v.dur);
      osc.connect(g);
      osc.start(start);
      osc.stop(start + v.dur);
      return;
    }
    noiseBuffer ??= whiteNoise(c);
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const f = c.createBiquadFilter();
    f.type = v.filter;
    f.frequency.setValueAtTime(v.freq, start);
    f.Q.setValueAtTime(v.q ?? 1, start);
    src.connect(f);
    f.connect(g);
    src.start(start);
    src.stop(start + v.dur);
  }

  return {
    async unlock() {
      if (silenced) return;
      if (!ctx) {
        const Ctor = env.AudioContext ?? env.webkitAudioContext;
        if (!Ctor) return;
        // Ambient: mixes with the user's music and respects the iOS silent switch.
        const session = env.navigator?.audioSession;
        if (session) session.type = "ambient";
        try {
          ctx = new Ctor();
          master = ctx.createGain();
          master.gain.value = MASTER_GAIN;
          master.connect(ctx.destination);
        } catch {
          ctx = undefined;
          return;
        }
      }
      if (ctx.state === "running") return;
      try {
        await ctx.resume();
      } catch {
        // Not a user gesture yet: the next gesture tries again.
      }
    },
    play(name) {
      if (silenced || muted || !ctx || !master || ctx.state !== "running") return;
      try {
        for (const v of RECIPES[name]) voice(ctx, master, v);
      } catch {
        // A sound that fails to schedule is not worth an error for the user.
      }
    },
    muted: () => muted,
    setMuted(m) {
      muted = m;
      storage.set("local", STORAGE_KEYS.local.sound, !m);
    },
  };
}

function whiteNoise(c: AudioContext): AudioBuffer {
  // Half a second covers the longest noise voice. Math.random is fine: this is audio, not state.
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * 0.5), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
