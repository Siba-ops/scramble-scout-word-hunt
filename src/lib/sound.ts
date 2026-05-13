// Tiny Web Audio sound effects + ambient music — no asset deps.
let ctx: AudioContext | null = null;
let sfxEnabled = true;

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
  setEnabled(v: boolean) {
    sfxEnabled = v;
  },
  correct() {
    if (!sfxEnabled) return;
    tone(660, 0.12, "triangle", 0.18, 0);
    tone(880, 0.18, "triangle", 0.18, 0.08);
    tone(1320, 0.22, "triangle", 0.15, 0.18);
  },
  wrong() {
    if (!sfxEnabled) return;
    tone(220, 0.18, "sawtooth", 0.12, 0);
    tone(160, 0.22, "sawtooth", 0.12, 0.1);
  },
  tick() {
    if (!sfxEnabled) return;
    tone(900, 0.05, "square", 0.06);
  },
  win() {
    if (!sfxEnabled) return;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.18, i * 0.1));
  },
};

/* -------- Ambient background music (gentle looping arpeggio) -------- */
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicGain: GainNode | null = null;

const MUSIC_NOTES = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63]; // C E G C G E

function musicNote(freq: number) {
  const c = getCtx();
  if (!c || !musicGain) return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.5, t0 + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
  osc.connect(g).connect(musicGain);
  osc.start(t0);
  osc.stop(t0 + 1.3);
}

export const music = {
  start() {
    const c = getCtx();
    if (!c) return;
    if (musicTimer) return;
    if (!musicGain) {
      musicGain = c.createGain();
      musicGain.gain.value = 0.08;
      musicGain.connect(c.destination);
    } else {
      musicGain.gain.value = 0.08;
    }
    let i = 0;
    musicNote(MUSIC_NOTES[0]);
    musicTimer = setInterval(() => {
      i = (i + 1) % MUSIC_NOTES.length;
      musicNote(MUSIC_NOTES[i]);
    }, 600);
  },
  stop() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
    if (musicGain) musicGain.gain.value = 0;
  },
};
