// Tiny Web Audio sound effects — no asset deps.
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = "sine", gain = 0.15, delay = 0) {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  correct() {
    tone(660, 0.12, "triangle", 0.18, 0);
    tone(880, 0.18, "triangle", 0.18, 0.08);
    tone(1320, 0.22, "triangle", 0.15, 0.18);
  },
  wrong() {
    tone(220, 0.18, "sawtooth", 0.12, 0);
    tone(160, 0.22, "sawtooth", 0.12, 0.1);
  },
  tick() {
    tone(900, 0.05, "square", 0.06);
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.18, i * 0.1));
  },
};
