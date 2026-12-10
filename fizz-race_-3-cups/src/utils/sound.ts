let audioCtx: AudioContext | null = null;
let isMuted = false;
let lastPopTime = 0;

export function getMuted(): boolean {
  return isMuted;
}

export function setMuted(next: boolean): void {
  isMuted = next;
}

export function ensureAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    } catch {
      return null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.15,
  freqEnd?: number,
  delay = 0,
): void {
  const ctx = ensureAudio();
  if (!ctx || isMuted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (freqEnd) {
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);
  }
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

function noise(
  duration: number,
  volume: number,
  filterType: BiquadFilterType,
  filterFreq: number,
  delay = 0,
): void {
  const ctx = ensureAudio();
  if (!ctx || isMuted) return;
  const count = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, count, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < count; i++) {
    channel[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  const t = ctx.currentTime + delay;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + duration * 0.2);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
}

export const sfx = {
  click: () => tone(660, 0.08, 'triangle', 0.12, 990),
  lock: () => {
    tone(520, 0.09, 'triangle', 0.14, 780);
    tone(780, 0.12, 'sine', 0.12, 1040, 0.07);
  },
  pour: () => {
    noise(0.9, 0.18, 'lowpass', 700);
    for (let i = 0; i < 6; i++) {
      tone(300 + Math.random() * 200, 0.1, 'sine', 0.08, 500, i * 0.14);
    }
  },
  powder: () => noise(0.6, 0.12, 'highpass', 2500),
  erupt: () => {
    noise(2.8, 0.3, 'highpass', 3500);
    tone(200, 0.5, 'sawtooth', 0.05, 700);
    tone(300, 0.4, 'triangle', 0.05, 900, 0.5);
  },
  pop: (nowMs: number) => {
    if (nowMs - lastPopTime < 70) return;
    lastPopTime = nowMs;
    tone(800 + Math.random() * 700, 0.05, 'sine', 0.05, 1800);
  },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.15, undefined, i * 0.11)),
  no: () => {
    tone(330, 0.15, 'square', 0.07, 200);
    tone(250, 0.2, 'square', 0.07, 150, 0.15);
  },
  ready: () => tone(880, 0.12, 'sine', 0.1, 1320),
};
