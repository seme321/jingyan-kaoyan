/* ============================================================================
   PRTS GACHA WEB AUDIO SYNTHESIZER
   Zero-asset procedural Web Audio SFX for warp charge, burst, card reveal & UI
   ============================================================================ */

const MUTE_STORAGE_KEY = 'jingyan_gacha_muted';

type AudioRarity = 'R' | 'SR' | 'SSR';

let sharedCtx: AudioContext | null = null;
const activeStopCallbacks = new Set<() => void>();
const activeTimers = new Set<number>();

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new Ctor();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {
        // Ignore autoplay restriction errors
      });
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function isGachaMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGachaMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
  if (muted) {
    stopWarpAudio();
  }
}

function registerNodeCleanup(node: AudioScheduledSourceNode, gain?: GainNode): void {
  const cleanup = () => {
    try {
      node.stop();
    } catch {
      // already stopped
    }
    try {
      node.disconnect();
      gain?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    activeStopCallbacks.delete(cleanup);
  };
  activeStopCallbacks.add(cleanup);
  node.onended = () => {
    try {
      node.disconnect();
      gain?.disconnect();
    } catch {
      // ignore
    }
    activeStopCallbacks.delete(cleanup);
  };
}

function scheduleTimer(fn: () => void, delayMs: number): void {
  const id = window.setTimeout(() => {
    activeTimers.delete(id);
    fn();
  }, delayMs);
  activeTimers.add(id);
}

/**
 * Stop all ongoing warp/burst synthesized audio nodes and pending timers.
 */
export function stopWarpAudio(): void {
  try {
    for (const id of Array.from(activeTimers)) {
      window.clearTimeout(id);
      activeTimers.delete(id);
    }
    for (const stopFn of Array.from(activeStopCallbacks)) {
      stopFn();
    }
    activeStopCallbacks.clear();
  } catch {
    // non-blocking
  }
}

function playTone(
  ctx: AudioContext,
  options: {
    freq: number;
    endFreq?: number;
    type?: OscillatorType;
    gainPeak: number;
    attackSec?: number;
    durationSec: number;
    delaySec?: number;
  }
): void {
  try {
    const now = ctx.currentTime + (options.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(options.freq, now);
    if (options.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, options.endFreq),
        now + options.durationSec
      );
    }

    const attack = Math.min(options.attackSec ?? 0.02, options.durationSec * 0.4);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(options.gainPeak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + options.durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    registerNodeCleanup(osc, gain);
    osc.start(now);
    osc.stop(now + options.durationSec + 0.03);
  } catch {
    // ignore
  }
}

/**
 * Play ~1.45s sci-fi hyperspace warp charge sound scaled by highest rarity.
 */
export function playWarpCharge(rarity: AudioRarity): void {
  stopWarpAudio();
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const duration = 1.45;

    // 1. Deep-sea sub-bass rumble / turbine sweep
    playTone(ctx, {
      freq: 62,
      endFreq: rarity === 'SSR' ? 148 : rarity === 'SR' ? 124 : 98,
      type: 'triangle',
      gainPeak: 0.08,
      attackSec: 0.18,
      durationSec: duration,
    });

    // 2. Filtered noise hyperspace wind
    const sampleRate = ctx.sampleRate;
    const bufferLen = Math.floor(sampleRate * duration);
    const noiseBuf = ctx.createBuffer(1, bufferLen, sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.6, now);
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(
      rarity === 'SSR' ? 2400 : rarity === 'SR' ? 1700 : 1200,
      now + duration
    );

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.055, now + 0.35);
    noiseGain.gain.linearRampToValueAtTime(0.09, now + 1.2);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noiseSrc.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    registerNodeCleanup(noiseSrc, noiseGain);
    noiseSrc.start(now);
    noiseSrc.stop(now + duration + 0.03);

    // 3. Rising carrier pitch scaled by rarity
    const peakFreq = rarity === 'SSR' ? 1046.5 : rarity === 'SR' ? 820 : 580;
    playTone(ctx, {
      freq: 210,
      endFreq: peakFreq,
      type: 'sine',
      gainPeak: 0.065,
      attackSec: 0.25,
      durationSec: duration,
    });

    // 4. SR fifth harmony / SSR crystalline shimmer ticks
    if (rarity === 'SR' || rarity === 'SSR') {
      playTone(ctx, {
        freq: 315,
        endFreq: peakFreq * 1.5,
        type: 'sine',
        gainPeak: 0.032,
        attackSec: 0.45,
        durationSec: duration - 0.15,
        delaySec: 0.15,
      });
    }

    if (rarity === 'SSR') {
      const shimmerFreqs = [1318.5, 1567.98, 2093.0];
      shimmerFreqs.forEach((f, idx) => {
        scheduleTimer(() => {
          if (isGachaMuted()) return;
          const c = getAudioContext();
          if (!c) return;
          playTone(c, {
            freq: f,
            type: 'sine',
            gainPeak: 0.028,
            attackSec: 0.02,
            durationSec: 0.36,
          });
        }, 680 + idx * 190);
      });
    }
  } catch {
    // ignore
  }
}

/**
 * Play burst chord when warp reaches whiteout peak.
 */
export function playWarpBurst(rarity: AudioRarity): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (rarity === 'R') {
      // Crisp cyan crystal dual-tone (C5 + G5)
      playTone(ctx, { freq: 523.25, type: 'sine', gainPeak: 0.09, durationSec: 0.45 });
      playTone(ctx, { freq: 783.99, type: 'triangle', gainPeak: 0.06, durationSec: 0.52, delaySec: 0.04 });
      return;
    }

    if (rarity === 'SR') {
      // Radiant violet ascending 4-note arpeggio (D5 -> F#5 -> A5 -> D6)
      const notes = [587.33, 739.99, 880.0, 1174.66];
      notes.forEach((freq, idx) => {
        playTone(ctx, {
          freq,
          type: idx === 3 ? 'triangle' : 'sine',
          gainPeak: idx === 3 ? 0.09 : 0.07,
          attackSec: 0.015,
          durationSec: 0.58,
          delaySec: idx * 0.055,
        });
      });
      return;
    }

    // SSR: Golden harp / starlight cascade (C5 -> E5 -> G5 -> B5 -> D6 -> G6) + warm sub pad
    playTone(ctx, {
      freq: 130.81,
      type: 'triangle',
      gainPeak: 0.075,
      attackSec: 0.03,
      durationSec: 1.15,
    });
    const ssrNotes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    ssrNotes.forEach((freq, idx) => {
      playTone(ctx, {
        freq,
        type: 'sine',
        gainPeak: idx >= 4 ? 0.08 : 0.065,
        attackSec: 0.012,
        durationSec: 0.9 - idx * 0.05,
        delaySec: idx * 0.045,
      });
    });
  } catch {
    // ignore
  }
}

/**
 * Play crisp crystal chime when stepping through card reveals.
 */
export function playCardReveal(rarity: AudioRarity, isNew: boolean): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const base = rarity === 'SSR' ? 783.99 : rarity === 'SR' ? 659.25 : 523.25;
    playTone(ctx, {
      freq: base,
      type: 'sine',
      gainPeak: 0.065,
      attackSec: 0.01,
      durationSec: 0.34,
    });
    playTone(ctx, {
      freq: base * 1.5,
      type: 'triangle',
      gainPeak: 0.04,
      attackSec: 0.01,
      durationSec: 0.42,
      delaySec: 0.035,
    });
    if (isNew) {
      playTone(ctx, {
        freq: base * 2,
        type: 'sine',
        gainPeak: 0.048,
        attackSec: 0.012,
        durationSec: 0.56,
        delaySec: 0.075,
      });
    }
  } catch {
    // ignore
  }
}

/**
 * Subtle mechanical terminal tick for switching banners / previewing operators.
 */
export function playUiTick(): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    playTone(ctx, {
      freq: 920,
      endFreq: 540,
      type: 'triangle',
      gainPeak: 0.038,
      attackSec: 0.004,
      durationSec: 0.055,
    });
  } catch {
    // ignore
  }
}

/**
 * Tactile metallic foil crinkle / zipper micro-tear sound modulated by tear progress (0..1).
 */
export function playFoilTearTick(progress: number): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const p = Math.min(1, Math.max(0, progress));
    const dur = 0.045;
    const len = Math.max(128, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600 + p * 2600, now);
    filter.Q.setValueAtTime(3.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055 + p * 0.045, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    registerNodeCleanup(src, gain);
    src.start(now);
    src.stop(now + dur + 0.01);

    // Subtle rising harmonic shimmer as tear approaches 100%
    playTone(ctx, {
      freq: 420 + p * 540,
      endFreq: 520 + p * 680,
      type: 'sine',
      gainPeak: 0.018 + p * 0.016,
      attackSec: 0.004,
      durationSec: 0.06,
    });
  } catch {
    // ignore
  }
}

/**
 * Crisp foil seal snap + light-leak release when pack finishes tearing open.
 */
export function playFoilRipBurst(rarity: AudioRarity): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const dur = 0.24;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1400, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    registerNodeCleanup(src, gain);
    src.start(now);
    src.stop(now + dur + 0.02);

    const chord =
      rarity === 'SSR'
        ? [523.25, 783.99, 1046.5, 1318.5]
        : rarity === 'SR'
          ? [440, 659.25, 880]
          : [392, 587.33];
    chord.forEach((freq, idx) => {
      playTone(ctx, {
        freq,
        type: idx === chord.length - 1 ? 'triangle' : 'sine',
        gainPeak: 0.055,
        attackSec: 0.01,
        durationSec: 0.42,
        delaySec: idx * 0.035,
      });
    });
  } catch {
    // ignore
  }
}

/**
 * Clean physical cardstock 3D flip whoosh.
 */
export function playCardFlip(): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    playTone(ctx, {
      freq: 280,
      endFreq: 680,
      type: 'sine',
      gainPeak: 0.042,
      attackSec: 0.015,
      durationSec: 0.14,
    });
    playTone(ctx, {
      freq: 1120,
      endFreq: 760,
      type: 'triangle',
      gainPeak: 0.028,
      attackSec: 0.008,
      durationSec: 0.09,
      delaySec: 0.04,
    });
  } catch {
    // ignore
  }
}

/**
 * Tactile playing-card flick/swipe-off sound when dealing to the next card in the stack.
 */
export function playCardFling(): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const dur = 0.13;
    const len = Math.max(128, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(2900, now + dur);
    bp.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    registerNodeCleanup(src, gain);
    src.start(now);
    src.stop(now + dur + 0.01);

    playTone(ctx, {
      freq: 360,
      endFreq: 780,
      type: 'triangle',
      gainPeak: 0.032,
      attackSec: 0.008,
      durationSec: 0.095,
    });
  } catch {
    // ignore
  }
}

/**
 * Slow-motion SSR golden reversal shimmer + rich major-9th crystalline bloom.
 */
export function playSsrSlowMoFlip(): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    // Warm sub swell under the slow-motion spin
    playTone(ctx, {
      freq: 110,
      endFreq: 164.81,
      type: 'triangle',
      gainPeak: 0.08,
      attackSec: 0.14,
      durationSec: 1.25,
    });
    // Rising liquid-gold shimmer pad
    playTone(ctx, {
      freq: 329.63,
      endFreq: 659.25,
      type: 'sine',
      gainPeak: 0.048,
      attackSec: 0.18,
      durationSec: 0.9,
    });
    // Sparkling golden harp cascade right as card snaps face-forward
    const cascade = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98, 2093.0];
    cascade.forEach((freq, idx) => {
      playTone(ctx, {
        freq,
        type: idx >= 4 ? 'triangle' : 'sine',
        gainPeak: idx >= 5 ? 0.062 : 0.068,
        attackSec: 0.014,
        durationSec: 0.95 - idx * 0.06,
        delaySec: 0.18 + idx * 0.055,
      });
    });
  } catch {
    // ignore
  }
}

/**
 * Celebratory sunbeam fanfare when Collector Level increases.
 */
export function playLevelUpFanfare(): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      playTone(ctx, {
        freq,
        type: idx >= 3 ? 'triangle' : 'sine',
        gainPeak: 0.068,
        attackSec: 0.012,
        durationSec: 0.55,
        delaySec: idx * 0.065,
      });
    });
  } catch {
    // ignore
  }
}

/**
 * Sparkling treasure burst sound when opening a Supply Chest.
 */
export function playChestOpen(): void {
  if (isGachaMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    playTone(ctx, {
      freq: 180,
      endFreq: 420,
      type: 'triangle',
      gainPeak: 0.07,
      attackSec: 0.01,
      durationSec: 0.18,
    });
    const sparkles = [880, 1174.66, 1396.91, 1760];
    sparkles.forEach((freq, idx) => {
      playTone(ctx, {
        freq,
        type: 'sine',
        gainPeak: 0.055,
        attackSec: 0.008,
        durationSec: 0.38,
        delaySec: 0.09 + idx * 0.045,
      });
    });
  } catch {
    // ignore
  }
}
