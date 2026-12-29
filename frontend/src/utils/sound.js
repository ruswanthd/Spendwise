const STORAGE_KEY = "spendwise_sound_enabled";

let audioCtx = null;
let unlocked = false;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

export function isSoundEnabled() {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, String(Boolean(enabled)));
  } catch {
    // Ignore storage quota errors
  }
}

export function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    if (!unlocked) {
      // Silent 1-frame buffer unlock for iOS Safari & mobile browsers
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      unlocked = true;
    }
    return ctx.state === "running";
  } catch {
    return false;
  }
}

function playTone({
  freq = 440,
  endFreq = null,
  startTime = 0,
  duration = 0.16,
  type = "sine",
  gainPeak = 0.08,
  ctx,
}) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;

  const t0 = ctx.currentTime + startTime;
  const tEnd = t0 + duration;

  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), tEnd);
  }

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.025, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(tEnd + 0.02);
}

/**
 * Play a synthesized studio UI sound effect.
 * Works reliably on Windows, macOS, Android, and iOS once audio is unlocked.
 */
export function playSound(kind = "click", { force = false } = {}) {
  if (!force && !isSoundEnabled()) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    switch (kind) {
      case "intro": {
        // Warm cinematic SpendWise title-reveal chord + rising shimmer
        // Sub bass swell
        playTone({ ctx, freq: 82.41, endFreq: 110, startTime: 0, duration: 1.5, type: "triangle", gainPeak: 0.09 });
        // Rich indigo pad arpeggio (A minor add9 -> Cmaj7 resolve)
        playTone({ ctx, freq: 220.0, startTime: 0.12, duration: 1.35, type: "sine", gainPeak: 0.055 });
        playTone({ ctx, freq: 329.63, startTime: 0.28, duration: 1.25, type: "sine", gainPeak: 0.05 });
        playTone({ ctx, freq: 493.88, startTime: 0.48, duration: 1.15, type: "sine", gainPeak: 0.045 });
        // Bright final shimmer chime
        playTone({ ctx, freq: 659.25, endFreq: 662, startTime: 0.72, duration: 1.1, type: "sine", gainPeak: 0.05 });
        playTone({ ctx, freq: 987.77, startTime: 0.92, duration: 0.95, type: "triangle", gainPeak: 0.025 });
        break;
      }
      case "success": {
        playTone({ ctx, freq: 523.25, startTime: 0, duration: 0.14, type: "sine", gainPeak: 0.065 });
        playTone({ ctx, freq: 659.25, startTime: 0.08, duration: 0.18, type: "sine", gainPeak: 0.065 });
        playTone({ ctx, freq: 783.99, startTime: 0.16, duration: 0.28, type: "triangle", gainPeak: 0.055 });
        break;
      }
      case "error": {
        playTone({ ctx, freq: 240, endFreq: 180, startTime: 0, duration: 0.16, type: "triangle", gainPeak: 0.065 });
        playTone({ ctx, freq: 195, endFreq: 145, startTime: 0.12, duration: 0.22, type: "triangle", gainPeak: 0.055 });
        break;
      }
      case "delete": {
        playTone({ ctx, freq: 380, endFreq: 160, startTime: 0, duration: 0.18, type: "sine", gainPeak: 0.05 });
        break;
      }
      case "info": {
        playTone({ ctx, freq: 587.33, startTime: 0, duration: 0.14, type: "sine", gainPeak: 0.045 });
        playTone({ ctx, freq: 739.99, startTime: 0.08, duration: 0.16, type: "sine", gainPeak: 0.035 });
        break;
      }
      case "whoosh": {
        playTone({ ctx, freq: 180, endFreq: 520, startTime: 0, duration: 0.22, type: "sine", gainPeak: 0.04 });
        break;
      }
      case "click":
      default: {
        playTone({ ctx, freq: 680, endFreq: 420, startTime: 0, duration: 0.05, type: "sine", gainPeak: 0.03 });
        break;
      }
    }
    return true;
  } catch {
    return false;
  }
}
