/**
 * Lightweight Web Audio synthesiser for binary trading feedback sounds.
 * No audio files — everything is generated on the fly, so it costs nothing to load.
 */

let ctx: AudioContext | null = null;

const STORAGE_KEY = "binary_sound_enabled";

// Sound is always on — there is no mute switch in the UI any more.
export const isSoundEnabled = (): boolean => true;

export const setSoundEnabled = (_on: boolean) => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
};

const getCtx = (): AudioContext | null => {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as any).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
};

interface ToneOptions {
  freq: number;
  to?: number;
  start?: number;
  duration?: number;
  gain?: number;
  type?: OscillatorType;
}

const tone = ({ freq, to, start = 0, duration = 0.14, gain = 0.12, type = "sine" }: ToneOptions) => {
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const vol = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to && to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + duration);
  vol.gain.setValueAtTime(0.0001, t0);
  vol.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  vol.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(vol).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
};

const play = (fn: () => void) => {
  if (!isSoundEnabled()) return;
  try {
    fn();
  } catch {
    /* audio is best-effort */
  }
};

/** Crisp confirmation click the instant a position opens. */
export const playPlaceSound = (direction: "HIGHER" | "LOWER") =>
  play(() => {
    if (direction === "HIGHER") {
      tone({ freq: 520, to: 880, duration: 0.11, gain: 0.1, type: "triangle" });
      tone({ freq: 1180, start: 0.07, duration: 0.07, gain: 0.05, type: "sine" });
    } else {
      tone({ freq: 520, to: 260, duration: 0.11, gain: 0.1, type: "triangle" });
      tone({ freq: 190, start: 0.07, duration: 0.08, gain: 0.05, type: "sine" });
    }
  });

/** Bright ascending chime on a winning settlement. */
export const playWinSound = () =>
  play(() => {
    tone({ freq: 660, duration: 0.12, gain: 0.1, type: "sine" });
    tone({ freq: 880, start: 0.1, duration: 0.13, gain: 0.11, type: "sine" });
    tone({ freq: 1320, start: 0.21, duration: 0.24, gain: 0.09, type: "sine" });
  });

/** Soft descending tone on a loss — noticeable but never harsh. */
export const playLossSound = () =>
  play(() => {
    tone({ freq: 320, to: 180, duration: 0.24, gain: 0.08, type: "sawtooth" });
    tone({ freq: 150, start: 0.16, duration: 0.18, gain: 0.05, type: "sine" });
  });

/** Neutral blip for a refunded tie. */
export const playTieSound = () =>
  play(() => {
    tone({ freq: 440, duration: 0.1, gain: 0.07, type: "sine" });
    tone({ freq: 440, start: 0.13, duration: 0.1, gain: 0.07, type: "sine" });
  });

/** Warm cash sound for a demo balance top-up. */
export const playTopupSound = () =>
  play(() => {
    tone({ freq: 780, duration: 0.09, gain: 0.08, type: "square" });
    tone({ freq: 1040, start: 0.08, duration: 0.14, gain: 0.07, type: "square" });
  });
